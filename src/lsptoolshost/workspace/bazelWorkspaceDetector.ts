/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';

const bazelWorkspaceMarkers = ['MODULE.bazel', 'WORKSPACE.bazel', 'WORKSPACE'];

/**
 * Detects whether the current workspace is (or is inside) a Bazel workspace.
 * First checks the VS Code workspace root for Bazel markers, then walks up
 * the filesystem to find an ancestor Bazel workspace root.
 * Returns the Bazel workspace root path (which may be above the opened folder).
 */
export async function detectBazelWorkspace(): Promise<string | undefined> {
    const bazelEnabled = vscode.workspace.getConfiguration().get<boolean>('dotnet.bazel.enabled', false);
    if (!bazelEnabled) {
        console.log('[Bazel] dotnet.bazel.enabled is false, skipping detection');
        return undefined;
    }

    const workspaceFolders = vscode.workspace.workspaceFolders;
    if (!workspaceFolders || workspaceFolders.length === 0) {
        console.log('[Bazel] No workspace folders found');
        return undefined;
    }

    const openedFolder = workspaceFolders[0].uri.fsPath;
    console.log(`[Bazel] Checking for Bazel workspace from: ${openedFolder}`);

    // Check the opened folder first, then walk up to find the Bazel workspace root
    const bazelRoot = findBazelWorkspaceRoot(openedFolder);
    if (bazelRoot !== undefined) {
        console.log(`[Bazel] Found Bazel workspace root: ${bazelRoot}`);
        return bazelRoot;
    }

    console.log('[Bazel] No Bazel workspace root found');
    return undefined;
}

/**
 * Walks up the directory tree from startDir looking for MODULE.bazel,
 * WORKSPACE.bazel, or WORKSPACE files. Returns the directory containing
 * the marker, or undefined if none found.
 */
function findBazelWorkspaceRoot(startDir: string): string | undefined {
    let dir = path.resolve(startDir);
    let parent = path.dirname(dir);

    // eslint-disable-next-line no-constant-condition
    while (true) {
        for (const marker of bazelWorkspaceMarkers) {
            if (fs.existsSync(path.join(dir, marker))) {
                return dir;
            }
        }
        if (parent === dir) {
            break;
        }
        dir = parent;
        parent = path.dirname(dir);
    }

    return undefined;
}

/**
 * Reads Bazel-related settings from the VS Code configuration.
 */
export function getBazelSettings(): {
    bazelPath: string;
    config: string | undefined;
    targets: string[];
    startupFlags: string[];
    loadingStrategy: string;
} {
    const config = vscode.workspace.getConfiguration('dotnet.bazel');
    return {
        bazelPath: config.get<string>('path', 'bazel'),
        config: config.get<string>('config') || undefined,
        targets: config.get<string[]>('targets', ['//...']),
        startupFlags: config.get<string[]>('startupFlags', []),
        loadingStrategy: config.get<string>('loadingStrategy', 'onDemand'),
    };
}

/**
 * Given a file path inside a Bazel workspace, walks up the directory tree
 * to find the nearest BUILD.bazel or BUILD file and returns the Bazel
 * package path relative to the workspace root (e.g., "//src/libraries/System.Collections").
 */
export function findBazelPackageForFile(filePath: string, workspaceRoot: string): string | undefined {
    let dir = path.dirname(filePath);
    const normalizedRoot = path.resolve(workspaceRoot);

    while (dir.startsWith(normalizedRoot)) {
        for (const buildFile of ['BUILD.bazel', 'BUILD']) {
            if (fs.existsSync(path.join(dir, buildFile))) {
                const relative = path.relative(normalizedRoot, dir);
                return relative === '' ? '//' : `//${relative}`;
            }
        }
        const parent = path.dirname(dir);
        if (parent === dir) {
            break;
        }
        dir = parent;
    }

    return undefined;
}
