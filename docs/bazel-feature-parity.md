# Bazel C# Support — Feature Parity Tracker

Tracks feature parity between MSBuild-based C# support and Bazel-based C# support
in the VSCode C# extension.

## Legend
- ✅ Implemented
- 🔧 Partial / needs work
- ❌ Not yet implemented
- N/A Not applicable

## Core IntelliSense

| Feature | MSBuild | Bazel | Notes |
|---------|---------|-------|-------|
| Syntax highlighting | ✅ | ✅ | Built into extension, no project system needed |
| Code completion | ✅ | 🔧 | Depends on workspace loading working correctly |
| Go to Definition | ✅ | 🔧 | Same — needs workspace project to resolve |
| Find References | ✅ | 🔧 | Cross-project refs depend on all targets loaded |
| Hover info | ✅ | 🔧 | Needs workspace |
| Signature help | ✅ | 🔧 | Needs workspace |
| Diagnostics / errors | ✅ | 🔧 | Needs workspace |
| Quick fixes / code actions | ✅ | 🔧 | Needs workspace |
| Rename symbol | ✅ | 🔧 | Cross-project rename needs all targets |
| Formatting | ✅ | 🔧 | Needs workspace for some features |

## Project System

| Feature | MSBuild | Bazel | Notes |
|---------|---------|-------|-------|
| Auto-detect workspace | ✅ | ✅ | Detects MODULE.bazel/WORKSPACE files |
| Load projects | ✅ | ✅ | Via `bazel aquery` → ProjectFileInfo |
| Multi-target framework | ✅ | ❌ | Bazel targets are single-framework |
| Project references | ✅ | 🔧 | Loaded as separate targets; cross-project nav via metadata refs |
| NuGet restore | ✅ | N/A | Bazel manages dependencies differently |
| Solution explorer | ✅ | ❌ | No solution-level grouping for Bazel |
| Project context switching | ✅ | ❌ | Single context per Bazel target |

## Build & Run

| Feature | MSBuild | Bazel | Notes |
|---------|---------|-------|-------|
| Build project | ✅ | ❌ | Use `bazel build` from terminal |
| Run project | ✅ | ❌ | Use `bazel run` from terminal |
| Debug (launch.json) | ✅ | ❌ | Need to configure debugger for bazel-bin output |
| Hot reload | ✅ | ❌ | Not applicable to Bazel |

## File Watching & Reload

| Feature | MSBuild | Bazel | Notes |
|---------|---------|-------|-------|
| Auto-reload on project change | ✅ | ❌ | Deferred: need to watch BUILD files |
| Manual reload | ✅ | ❌ | Need "Reload Bazel Projects" command |
| File added/removed detection | ✅ | ❌ | Need to re-run aquery on BUILD change |

## Source Generators & Analyzers

| Feature | MSBuild | Bazel | Notes |
|---------|---------|-------|-------|
| Source generators | ✅ | 🔧 | Analyzers in command line should be picked up |
| Analyzer diagnostics | ✅ | 🔧 | Same — analyzer paths must resolve |
| Generated source viewing | ✅ | ❌ | Depends on generator output path |

## Workspace Status UI

| Feature | MSBuild | Bazel | Notes |
|---------|---------|-------|-------|
| Status bar indicator | ✅ | ✅ | Shows "Bazel Workspace" |
| Open solution command | ✅ | N/A | Not applicable |
| Workspace loading progress | ✅ | ✅ | Reuses project initialization events |

## Settings

| Feature | MSBuild | Bazel | Notes |
|---------|---------|-------|-------|
| Default solution | ✅ | N/A | |
| Binary log path | ✅ | N/A | |
| Automatic restore | ✅ | N/A | |
| Bazel enabled | N/A | ✅ | `dotnet.bazel.enabled` |
| Bazel path | N/A | ✅ | `dotnet.bazel.path` |
| Bazel config | N/A | ✅ | `dotnet.bazel.config` |
| Bazel targets | N/A | ✅ | `dotnet.bazel.targets` |
| Bazel startup flags | N/A | ✅ | `dotnet.bazel.startupFlags` |

## Dev Kit Integration

| Feature | MSBuild | Bazel | Notes |
|---------|---------|-------|-------|
| Works without Dev Kit | ✅ | ✅ | Bazel path bypasses Dev Kit |
| Works with Dev Kit | ✅ | ❌ | Dev Kit may try to load MSBuild projects |

## Known Limitations

1. **Build required first**: Reference DLLs must exist on disk before opening workspace.
   Need to run `bazel build <targets>` before the extension can resolve references.

2. **No incremental reload**: Changes to BUILD files require manually restarting the
   language server. File watching is deferred.

3. **Path resolution**: Bazel uses execroot-relative paths. The aquery parser resolves
   these relative to the workspace root, but symlink resolution (bazel-bin, bazel-out)
   may need tuning for some setups.

4. **Large workspaces**: Running `bazel aquery //...` on a very large workspace may be
   slow. Use `dotnet.bazel.targets` to scope to specific packages.

5. **No project-level operations**: Build, run, debug, restore commands are MSBuild-specific
   and don't apply in Bazel mode.
