var TestRunner;

function dependenciesTestPlugin(id, requires, ready) {
    return {
        id: id,
        requires: requires,
        isReady: function () { return ready; }
    };
}

function dependenciesTestCheck(plugins) {
    var errors;
    var result = checkDependencies(plugins, function (reported) { errors = reported; });
    return { ok: result, errors: errors.join('\n') };
}

TestRunner.add('dependencies_self_registration', function () {
    var plugin, count = 0, i;
    for (i = 0; i < WinIBWPlugins.length; i++) {
        if (WinIBWPlugins[i].id === 'dependencies') {
            plugin = WinIBWPlugins[i];
            count++;
        }
    }
    TestRunner.assert(count === 1, 'The checker must register itself exactly once');
    TestRunner.assert(plugin.isReady() === true, 'The checker APIs must be ready');
    TestRunner.assert(dependenciesTestCheck([
        plugin,
        dependenciesTestPlugin('consumer', [{ id: 'dependencies' }], true)
    ]).ok, 'A plugin must be able to depend on the checker');
});

TestRunner.add('dependencies_transitive', function () {
    var plugins = [
        dependenciesTestPlugin('zdb', [{ id: 'misc' }], true),
        dependenciesTestPlugin('misc', [{ id: 'notify' }], true),
        dependenciesTestPlugin('notify', [], true)
    ];
    TestRunner.assert(dependenciesTestCheck(plugins).ok, 'Registered dependencies should pass');
    plugins[2].isReady = function () { return false; };
    TestRunner.assert(dependenciesTestCheck(plugins).errors.indexOf('notify: required API') !== -1,
        'Transitive readiness failure must be reported');
});

TestRunner.add('dependencies_missing_duplicate_and_cycle', function () {
    var plugins = [
        dependenciesTestPlugin('a', [{ id: 'b' }], true),
        dependenciesTestPlugin('b', [{ id: 'a' }, { id: 'missing' }], true)
    ];
    var result = dependenciesTestCheck(plugins);
    TestRunner.assert(!result.ok, 'Invalid dependency graph must fail');
    TestRunner.assert(result.errors.indexOf('Dependency cycle:') !== -1, 'Cycle must be reported');
    TestRunner.assert(result.errors.indexOf('missing is not registered') !== -1, 'Missing dependency must be reported');
    plugins.push(dependenciesTestPlugin('b', [], true));
    TestRunner.assert(dependenciesTestCheck(plugins).errors.indexOf('Duplicate plugin ID: b') !== -1,
        'Duplicate dependency must be reported');
});

TestRunner.add('dependencies_invalid_metadata', function () {
    var plugins = [dependenciesTestPlugin('a', [{ id: 'b', minVersion: '1.0.0' }], true),
        dependenciesTestPlugin('b', [], true)];
    TestRunner.assert(!dependenciesTestCheck([]).ok, 'Empty registry must not pass');
    TestRunner.assert(dependenciesTestCheck(plugins).errors.indexOf('unsupported dependency field') !== -1,
        'Unsupported version constraint must not pass');
    plugins[0].requires = null;
    TestRunner.assert(!dependenciesTestCheck(plugins).ok, 'Invalid requirements must not pass');
    plugins[0].requires = [];
    delete plugins[0].isReady;
    TestRunner.assert(!dependenciesTestCheck(plugins).ok, 'Missing readiness check must not pass');
});

TestRunner.add('dependencies_require_registration', function () {
    var plugins = [dependenciesTestPlugin('a', [{ id: 'legacy' }], true)];
    TestRunner.assert(dependenciesTestCheck(plugins).errors.indexOf('legacy is not registered') !== -1,
        'An unregistered dependency must not pass');
    plugins[0].requires[0].isReady = function () { return true; };
    TestRunner.assert(!dependenciesTestCheck(plugins).ok,
        'A consumer probe must not replace the dependency registration');
});

TestRunner.add('dependencies_reload_registry', function () {
    var oldA = dependenciesTestPlugin('a', [], true);
    var oldRemoved = dependenciesTestPlugin('removed', [], true);
    var newA = dependenciesTestPlugin('a', [], true);
    var plugins = [oldA, oldRemoved, newA];
    _removePreviouslyCheckedPlugins(plugins, [oldA, oldRemoved]);
    TestRunner.assert(plugins.length === 1 && plugins[0] === newA,
        'Reload must replace old registrations and remove unloaded plugins');
    TestRunner.assert(dependenciesTestCheck(plugins).ok, 'Reloaded plugin should pass');

    var duplicate = dependenciesTestPlugin('a', [], true);
    plugins.push(duplicate);
    _removePreviouslyCheckedPlugins(plugins, [oldA, oldRemoved]);
    TestRunner.assert(dependenciesTestCheck(plugins).errors.indexOf('Duplicate plugin ID: a') !== -1,
        'Distinct registrations with the same ID must still be reported');
});

TestRunner.add('dependencies_plugin_status', function () {
    var plugins = [
        dependenciesTestPlugin('ready', [], true),
        dependenciesTestPlugin('not-ready', [], false),
        { id: 'unknown', requires: [] }
    ];
    var status = getPluginStatusList(plugins);
    TestRunner.assert(status.length === 3, 'Each registration should have a status');
    TestRunner.assert(status[0].id === 'ready' && status[0].installed === true,
        'Ready plugin should be reported as ready');
    TestRunner.assert(status[1].id === 'not-ready' && status[1].installed === false,
        'Unavailable API should be reported as not ready');
    TestRunner.assert(status[2].id === 'unknown' && status[2].installed === null,
        'A missing readiness check should remain unknown');
    TestRunner.assert(getPluginStatusList([]).length === 0, 'An empty registry should produce an empty list');
});
