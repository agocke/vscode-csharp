/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import * as vscode from 'vscode';
import { jest, describe, test, expect, beforeEach } from '@jest/globals';
import { detectBazelWorkspace, getBazelSettings } from '../../../src/lsptoolshost/workspace/bazelWorkspaceDetector';
import { getWorkspaceConfiguration } from '../../fakes';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mockJoinPath(): () => void {
    // The vscode mock doesn't include Uri.joinPath, so we add it directly
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const uriObj = vscode.Uri as any;
    const original = uriObj.joinPath;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    uriObj.joinPath = (base: any, ...segments: string[]) => {
        const joined = [base.fsPath, ...segments].join('/');
        return { fsPath: joined, path: joined } as vscode.Uri;
    };
    return () => {
        if (original) {
            uriObj.joinPath = original;
        } else {
            delete uriObj.joinPath;
        }
    };
}

function mockFsStat(existingFiles: string[]): void {
    const mockFs = {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        stat: jest.fn<any>().mockImplementation(async (uri: vscode.Uri) => {
            if (existingFiles.some((f) => uri.fsPath.endsWith(f))) {
                return Promise.resolve({} as vscode.FileStat);
            }
            return Promise.reject(new Error('Not found'));
        }),
    };
    Object.defineProperty(vscode.workspace, 'fs', { value: mockFs, configurable: true });
}

describe('Bazel Workspace Detector', () => {
    let mockConfig: vscode.WorkspaceConfiguration;

    beforeEach(() => {
        jest.restoreAllMocks();
        mockConfig = getWorkspaceConfiguration();
        jest.spyOn(vscode.workspace, 'getConfiguration').mockReturnValue(mockConfig);
    });

    describe('detectBazelWorkspace', () => {
        test('returns undefined when dotnet.bazel.enabled is false', async () => {
            const result = await detectBazelWorkspace();
            expect(result).toBeUndefined();
        });

        test('returns undefined when dotnet.bazel.enabled is false explicitly', async () => {
            await mockConfig.update('dotnet.bazel.enabled', false);
            const result = await detectBazelWorkspace();
            expect(result).toBeUndefined();
        });

        test('returns undefined when no workspace folders', async () => {
            await mockConfig.update('dotnet.bazel.enabled', true);
            jest.replaceProperty(vscode.workspace, 'workspaceFolders', undefined);

            const result = await detectBazelWorkspace();
            expect(result).toBeUndefined();
        });

        test('returns undefined when workspace folders is empty', async () => {
            await mockConfig.update('dotnet.bazel.enabled', true);
            jest.replaceProperty(vscode.workspace, 'workspaceFolders', []);

            const result = await detectBazelWorkspace();
            expect(result).toBeUndefined();
        });

        test('returns workspace root when MODULE.bazel exists', async () => {
            await mockConfig.update('dotnet.bazel.enabled', true);

            const workspaceFolder = {
                uri: { fsPath: '/my/workspace', path: '/my/workspace' } as vscode.Uri,
                name: 'workspace',
                index: 0,
            };
            jest.replaceProperty(vscode.workspace, 'workspaceFolders', [workspaceFolder]);

            const restoreJoinPath = mockJoinPath();
            mockFsStat(['MODULE.bazel']);

            const result = await detectBazelWorkspace();
            expect(result).toEqual('/my/workspace');

            restoreJoinPath();
        });

        test('returns workspace root when WORKSPACE file exists (no MODULE.bazel)', async () => {
            await mockConfig.update('dotnet.bazel.enabled', true);

            const workspaceFolder = {
                uri: { fsPath: '/my/workspace', path: '/my/workspace' } as vscode.Uri,
                name: 'workspace',
                index: 0,
            };
            jest.replaceProperty(vscode.workspace, 'workspaceFolders', [workspaceFolder]);

            const restoreJoinPath = mockJoinPath();
            // Only WORKSPACE exists (ends with '/WORKSPACE', not '.bazel')
            mockFsStat(['/WORKSPACE']);

            const result = await detectBazelWorkspace();
            expect(result).toEqual('/my/workspace');

            restoreJoinPath();
        });

        test('returns undefined when no Bazel marker files exist', async () => {
            await mockConfig.update('dotnet.bazel.enabled', true);

            const workspaceFolder = {
                uri: { fsPath: '/my/workspace', path: '/my/workspace' } as vscode.Uri,
                name: 'workspace',
                index: 0,
            };
            jest.replaceProperty(vscode.workspace, 'workspaceFolders', [workspaceFolder]);

            const restoreJoinPath = mockJoinPath();
            mockFsStat([]); // No files exist

            const result = await detectBazelWorkspace();
            expect(result).toBeUndefined();

            restoreJoinPath();
        });
    });

    describe('getBazelSettings', () => {
        test('returns defaults when no settings configured', () => {
            const settings = getBazelSettings();
            expect(settings.bazelPath).toEqual('bazel');
            expect(settings.config).toBeUndefined();
            expect(settings.targets).toEqual(['//...']);
            expect(settings.startupFlags).toEqual([]);
        });

        test('returns custom bazel path', async () => {
            // getBazelSettings reads from "dotnet.bazel" section
            // The mock getConfiguration ignores the section and returns the same config object
            await mockConfig.update('path', 'custom-bazel');
            const settings = getBazelSettings();
            expect(settings.bazelPath).toEqual('custom-bazel');
        });

        test('returns custom config', async () => {
            await mockConfig.update('config', 'release');
            const settings = getBazelSettings();
            expect(settings.config).toEqual('release');
        });

        test('returns custom targets', async () => {
            await mockConfig.update('targets', ['//src/...', '//lib/...']);
            const settings = getBazelSettings();
            expect(settings.targets).toEqual(['//src/...', '//lib/...']);
        });

        test('returns custom startup flags', async () => {
            await mockConfig.update('startupFlags', ['--host_jvm_args=-Xmx4g']);
            const settings = getBazelSettings();
            expect(settings.startupFlags).toEqual(['--host_jvm_args=-Xmx4g']);
        });

        test('treats empty config string as undefined', async () => {
            await mockConfig.update('config', '');
            const settings = getBazelSettings();
            expect(settings.config).toBeUndefined();
        });
    });
});
