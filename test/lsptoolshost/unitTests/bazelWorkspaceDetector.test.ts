/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import * as vscode from 'vscode';
import { jest, describe, test, expect, beforeEach } from '@jest/globals';
import {
    detectBazelWorkspace,
    getBazelSettings,
    findBazelPackageForFile,
} from '../../../src/lsptoolshost/workspace/bazelWorkspaceDetector';
import { getWorkspaceConfiguration } from '../../fakes';

// Mock the fs module so we can control existsSync
jest.mock('fs', () => ({
    ...jest.requireActual<typeof import('fs')>('fs'),
    existsSync: jest.fn<(p: string | Buffer | URL) => boolean>().mockReturnValue(false),
}));

// eslint-disable-next-line @typescript-eslint/no-require-imports
const fs = require('fs') as typeof import('fs');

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

        test('returns workspace root when MODULE.bazel exists at root', async () => {
            await mockConfig.update('dotnet.bazel.enabled', true);

            const workspaceFolder = {
                uri: { fsPath: '/my/workspace', path: '/my/workspace' } as vscode.Uri,
                name: 'workspace',
                index: 0,
            };
            jest.replaceProperty(vscode.workspace, 'workspaceFolders', [workspaceFolder]);
            (fs.existsSync as jest.Mock).mockImplementation((p) => {
                return String(p) === '/my/workspace/MODULE.bazel';
            });

            const result = await detectBazelWorkspace();
            expect(result).toEqual('/my/workspace');
        });

        test('returns ancestor root when MODULE.bazel is in parent directory', async () => {
            await mockConfig.update('dotnet.bazel.enabled', true);

            // User opened a subfolder like /my/workspace/src/libraries/System.Collections
            const workspaceFolder = {
                uri: {
                    fsPath: '/my/workspace/src/libraries/System.Collections',
                    path: '/my/workspace/src/libraries/System.Collections',
                } as vscode.Uri,
                name: 'System.Collections',
                index: 0,
            };
            jest.replaceProperty(vscode.workspace, 'workspaceFolders', [workspaceFolder]);
            (fs.existsSync as jest.Mock).mockImplementation((p) => {
                return String(p) === '/my/workspace/MODULE.bazel';
            });

            const result = await detectBazelWorkspace();
            expect(result).toEqual('/my/workspace');
        });

        test('returns workspace root when WORKSPACE file exists', async () => {
            await mockConfig.update('dotnet.bazel.enabled', true);

            const workspaceFolder = {
                uri: { fsPath: '/my/workspace', path: '/my/workspace' } as vscode.Uri,
                name: 'workspace',
                index: 0,
            };
            jest.replaceProperty(vscode.workspace, 'workspaceFolders', [workspaceFolder]);
            (fs.existsSync as jest.Mock).mockImplementation((p) => {
                return String(p) === '/my/workspace/WORKSPACE';
            });

            const result = await detectBazelWorkspace();
            expect(result).toEqual('/my/workspace');
        });

        test('returns undefined when no Bazel marker files exist', async () => {
            await mockConfig.update('dotnet.bazel.enabled', true);

            const workspaceFolder = {
                uri: { fsPath: '/my/workspace', path: '/my/workspace' } as vscode.Uri,
                name: 'workspace',
                index: 0,
            };
            jest.replaceProperty(vscode.workspace, 'workspaceFolders', [workspaceFolder]);
            (fs.existsSync as jest.Mock).mockReturnValue(false);

            const result = await detectBazelWorkspace();
            expect(result).toBeUndefined();
        });
    });

    describe('findBazelPackageForFile', () => {
        test('finds package at same directory as file', () => {
            (fs.existsSync as jest.Mock).mockImplementation((p) => {
                return String(p) === '/repo/src/lib/BUILD.bazel';
            });
            const result = findBazelPackageForFile('/repo/src/lib/Foo.cs', '/repo');
            expect(result).toEqual('//src/lib');
        });

        test('walks up to parent directory', () => {
            (fs.existsSync as jest.Mock).mockImplementation((p) => {
                return String(p) === '/repo/src/BUILD.bazel';
            });
            const result = findBazelPackageForFile('/repo/src/lib/sub/Foo.cs', '/repo');
            expect(result).toEqual('//src');
        });

        test('returns // for root package', () => {
            (fs.existsSync as jest.Mock).mockImplementation((p) => {
                return String(p) === '/repo/BUILD.bazel';
            });
            const result = findBazelPackageForFile('/repo/Foo.cs', '/repo');
            expect(result).toEqual('//');
        });

        test('returns undefined when no BUILD file found', () => {
            (fs.existsSync as jest.Mock).mockReturnValue(false);
            const result = findBazelPackageForFile('/repo/src/Foo.cs', '/repo');
            expect(result).toBeUndefined();
        });
    });

    describe('getBazelSettings', () => {
        test('returns defaults when no settings configured', () => {
            const settings = getBazelSettings();
            expect(settings.bazelPath).toEqual('bazel');
            expect(settings.config).toBeUndefined();
            expect(settings.targets).toEqual(['//...']);
            expect(settings.startupFlags).toEqual([]);
            expect(settings.loadingStrategy).toEqual('onDemand');
        });

        test('returns custom bazel path', async () => {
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

        test('returns custom loading strategy', async () => {
            await mockConfig.update('loadingStrategy', 'eager');
            const settings = getBazelSettings();
            expect(settings.loadingStrategy).toEqual('eager');
        });
    });
});
