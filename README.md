# WinIBW Dependencies

Checks dependencies declared by WinIBW plugins. It does not change preferences,
install plugins or contact CBS.

## Installation and startup

Add the directory containing `dependencies.js` and `ScriptFileList.txt` to
WinIBW's script locations. `checkDependencies()` runs immediately when the
script is loaded and displays the result. It can also be run manually after
loading or reloading scripts.

The checker must execute **after** the plugins to be checked have registered
themselves. The order of separate `prefs.scriptLocations` has not been
verified; test it in WinIBW and adjust the order as necessary. A successful
check covers only registered plugins: a plugin loaded after the checker, or
one that never registered and is not required by a registered plugin, cannot
be detected. The check reports problems but does not stop plugin actions.
The checker registers itself as `dependencies`, so other plugins can declare
it as a dependency. A successful check may include only the checker itself.
On reload, the checker removes the registration objects from its previous
automatic check before checking the newly loaded registrations. It must load
once per reload, after all plugins; distinct new registrations with the same ID
are still reported as duplicates. After updating from an older checker in an
already-running session, restart WinIBW once to clear any existing duplicates.

## Registering a plugin

Each plugin includes its own metadata in a loaded script:

```javascript
var WinIBWPlugins = typeof WinIBWPlugins === 'undefined' ? [] : WinIBWPlugins;
WinIBWPlugins.push({
    id: 'example',
    requires: [{ id: 'notify' }],
    isReady: function () {
        return typeof Example !== 'undefined' && Example !== null &&
            typeof Example.run === 'function';
    }
});
```

IDs are case-sensitive and must be unique. Use `requires: []` for a plugin with
no dependencies. The readiness check should be side-effect-free, return a
boolean, and verify the plugin's own APIs. Registration does not require the
checker to load first. Every dependency must register itself; a consumer's API
probe is not a substitute.

`getPluginStatusList()` returns registered IDs and their readiness as objects
with `id` and `installed` fields. The historical `installed` name indicates
API readiness, not proof of installation: it is `true` or `false` when an
`isReady` function exists and `null` when it does not. An invalid registry is
reported in the message bar and returns `null`. Unregistered plugins are not
included.

The checker reports missing registrations, invalid metadata, unavailable APIs,
duplicate IDs, and cycles, including transitive dependencies. A missing
registration may indicate an absent plugin, a load failure, or an older plugin
without metadata. The `version` field is informational: version comparisons
are not implemented, and dependency declarations support only `id`.

For tests, `checkDependencies(plugins, report)` accepts a registry and a
callback that receives the error array; it returns `true` only when there are
no errors. Normal use calls it without arguments.

## Tests

Configure the test location separately, along with `testrunner` and this
plugin. Ensure the test harness loads before `dependencies.tests.js` registers
tests, and the implementation is loaded before running them. WinIBW loads
scripts within a script list bottom-to-top. Run individual tests with
`TestRunner.run('dependencies_transitive')` or use the existing test runner.
These tests use in-memory metadata and do not send CBS commands.
