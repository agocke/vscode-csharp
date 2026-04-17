/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import * as vscode from 'vscode';

/**
 * Detects whether the current workspace is a Bazel workspace by looking for
 * MODULE.bazel or WORKSPACE files at the workspace root.
 */
export async function detectBazelWorkspace(): Promise<string | undefined> {
    const bazelEnabled = vscode.workspace.getConfiguration().get<boolean>('dotnet.bazel.enabled', false);
    if (!bazelEnabled) {
        return undefined;
    }

    const workspaceFolders = vscode.workspace.workspaceFolders;
    if (!workspaceFolders || workspaceFolders.length === 0) {
        return undefined;
    }

    // Check the first workspace folder for Bazel workspace markers
    const workspaceRoot = workspaceFolders[0].uri.fsPath;

    const bazelMarkers = ['MODULE.bazel', 'WORKSPACE.bazel', 'WORKSPACE'];
    for (const marker of bazelMarkers) {
        const markerUri = vscode.Uri.joinPath(workspaceFolders[0].uri, marker);
        try {
            await vscode.workspace.fs.stat(markerUri);
            return workspaceRoot;
        } catch {
            // File doesn't exist, try next marker
        }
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
} {
    const config = vscode.workspace.getConfiguration('dotnet.bazel');
    return {
        bazelPath: config.get<string>('path', 'bazel'),
        config: config.get<string>('config') || undefined,
        targets: config.get<string[]>('targets', ['//...']),
        startupFlags: config.get<string[]>('startupFlags', []),
    };
}
