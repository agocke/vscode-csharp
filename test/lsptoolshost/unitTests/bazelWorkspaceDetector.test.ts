/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import * as vscode from 'vscode';
import { jest, describe, test, expect, beforeEach } from '@jest/globals';
import { detectBazelWorkspace, getBazelSettings } from '../../../src/lsptoolshost/workspace/bazelWorkspaceDetector';
import { getWorkspaceConfiguration } from '../../fakes';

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

            // Mock vscode.Uri.joinPath to return a URI
            const mockJoinPath = jest.spyOn(vscode.Uri, 'joinPath' as any).mockImplementation(
                (_base: vscode.Uri, ...pathSegments: string[]) => {
                    const joined = [_base.fsPath, ...pathSegments].join('/');
                    return { fsPath: joined, path: joined } as vscode.Uri;
                }
            );

            // Mock vscode.workspace.fs.stat to succeed for MODULE.bazel
            const mockFs = {
                stat: jest.fn<(uri: vscode.Uri) => Promise<vscode.FileStat>>().mockImplementation(
                    (uri: vscode.Uri) => {
                        if (uri.fsPath.endsWith('MODULE.bazel')) {
                            return Promise.resolve({} as vscode.FileStat);
                        }
                        return Promise.reject(new Error('Not found'));
                    }
                ),
            };
            Object.defineProperty(vscode.workspace, 'fs', { value: mockFs, configurable: true });

            const result = await detectBazelWorkspace();
            expect(result).toEqual('/my/workspace');

            mockJoinPath.mockRestore();
        });

        test('returns workspace root when WORKSPACE file exists (no MODULE.bazel)', async () => {
            await mockConfig.update('dotnet.bazel.enabled', true);

            const workspaceFolder = {
                uri: { fsPath: '/my/workspace', path: '/my/workspace' } as vscode.Uri,
                name: 'workspace',
                index: 0,
            };
            jest.replaceProperty(vscode.workspace, 'workspaceFolders', [workspaceFolder]);

            const mockJoinPath = jest.spyOn(vscode.Uri, 'joinPath' as any).mockImplementation(
                (_base: vscode.Uri, ...pathSegments: string[]) => {
                    const joined = [_base.fsPath, ...pathSegments].join('/');
                    return { fsPath: joined, path: joined } as vscode.Uri;
                }
            );

            // Only WORKSPACE exists, not MODULE.bazel or WORKSPACE.bazel
            const mockFs = {
                stat: jest.fn<(uri: vscode.Uri) => Promise<vscode.FileStat>>().mockImplementation(
                    (uri: vscode.Uri) => {
                        if (uri.fsPath.endsWith('/WORKSPACE') && !uri.fsPath.endsWith('.bazel')) {
                            return Promise.resolve({} as vscode.FileStat);
                        }
                        return Promise.reject(new Error('Not found'));
                    }
                ),
            };
            Object.defineProperty(vscode.workspace, 'fs', { value: mockFs, configurable: true });

            const result = await detectBazelWorkspace();
            expect(result).toEqual('/my/workspace');

            mockJoinPath.mockRestore();
        });

        test('returns undefined when no Bazel marker files exist', async () => {
            await mockConfig.update('dotnet.bazel.enabled', true);

            const workspaceFolder = {
                uri: { fsPath: '/my/workspace', path: '/my/workspace' } as vscode.Uri,
                name: 'workspace',
                index: 0,
            };
            jest.replaceProperty(vscode.workspace, 'workspaceFolders', [workspaceFolder]);

            const mockJoinPath = jest.spyOn(vscode.Uri, 'joinPath' as any).mockImplementation(
                (_base: vscode.Uri, ...pathSegments: string[]) => {
                    const joined = [_base.fsPath, ...pathSegments].join('/');
                    return { fsPath: joined, path: joined } as vscode.Uri;
                }
            );

            // No marker files exist
            const mockFs = {
                stat: jest.fn<(uri: vscode.Uri) => Promise<vscode.FileStat>>().mockRejectedValue(
                    new Error('Not found')
                ),
            };
            Object.defineProperty(vscode.workspace, 'fs', { value: mockFs, configurable: true });

            const result = await detectBazelWorkspace();
            expect(result).toBeUndefined();

            mockJoinPath.mockRestore();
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
