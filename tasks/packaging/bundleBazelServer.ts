/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import * as cp from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { languageServerDirectory } from '../projectPaths';

/**
 * Publishes the Roslyn language server from a local fork into .roslyn/ so it can be
 * bundled into the VSIX. This replaces the NuGet-based restore used by the official extension.
 */

const roslynRoot = process.env.ROSLYN_ROOT || path.resolve(__dirname, '..', '..', '..', 'roslyn');
const projectPath = path.join(
    roslynRoot,
    'src',
    'LanguageServer',
    'Microsoft.CodeAnalysis.LanguageServer',
    'Microsoft.CodeAnalysis.LanguageServer.csproj'
);

if (!fs.existsSync(projectPath)) {
    console.error(`Roslyn project not found at: ${projectPath}`);
    console.error(`Set ROSLYN_ROOT environment variable to point to your Roslyn fork.`);
    process.exit(1);
}

// Clean the output directory
if (fs.existsSync(languageServerDirectory)) {
    fs.rmSync(languageServerDirectory, { recursive: true, force: true });
}
fs.mkdirSync(languageServerDirectory, { recursive: true });

const configuration = process.env.ROSLYN_CONFIGURATION || 'Debug';

console.log(`Publishing Roslyn language server from: ${roslynRoot}`);
console.log(`Configuration: ${configuration}`);
console.log(`Output: ${languageServerDirectory}`);

// Publish as framework-dependent (requires dotnet runtime, but works cross-platform)
const publishArgs = ['publish', projectPath, '-c', configuration, '-o', languageServerDirectory, '--no-restore'];

console.log(`Running: dotnet ${publishArgs.join(' ')}`);

const result = cp.spawnSync('dotnet', publishArgs, {
    stdio: 'inherit',
    cwd: roslynRoot,
});

if (result.status !== 0) {
    console.error('Failed to publish Roslyn language server.');
    process.exit(result.status ?? 1);
}

// Verify the output
const dllPath = path.join(languageServerDirectory, 'Microsoft.CodeAnalysis.LanguageServer.dll');
if (!fs.existsSync(dllPath)) {
    console.error(`Expected output not found: ${dllPath}`);
    process.exit(1);
}

console.log(`\nRoslyn language server published successfully to .roslyn/`);
console.log(`Server DLL: ${dllPath}`);
