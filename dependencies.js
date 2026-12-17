var WinIBWPlugins = typeof WinIBWPlugins === 'undefined' ? [] : WinIBWPlugins;
var WinIBWPreviousPlugins = typeof WinIBWPreviousPlugins === 'undefined' ? [] : WinIBWPreviousPlugins;

function _removePreviouslyCheckedPlugins(plugins, previous) {
    var i, j;
    for (i = plugins.length - 1; i >= 0; i--) {
        for (j = 0; j < previous.length; j++) {
            if (plugins[i] === previous[j]) {
                plugins.splice(i, 1);
                break;
            }
        }
    }
}

function checkDependencies(plugins, report) {
    var errors = [];
    var state = [];
    var i, k;

    if (typeof plugins === 'undefined') plugins = WinIBWPlugins;
    if (typeof report === 'undefined') {
        report = function (errors) {
            if (errors.length > 0) {
                messageBox('Dependency check', 'Problems found:\n\n- ' + errors.join('\n- '), 'error-icon');
            } else {
                activeWindow.appendMessage('All registered plugin dependencies are available.', 3);
            }
        };
    }

    function isArray(value) {
        return Object.prototype.toString.call(value) === '[object Array]';
    }

    function find(id) {
        var found = -1;
        var j;
        for (j = 0; j < plugins.length; j++) {
            if (plugins[j] && plugins[j].id === id) {
                if (found !== -1) return -2;
                found = j;
            }
        }
        return found;
    }

    function visit(index, path) {
        var plugin = plugins[index];
        var requirements = plugin.requires;
        var dependency, dependencyIndex, key, j;

        if (state[index] === 2) return;
        if (state[index] === 1) {
            errors.push('Dependency cycle: ' + path);
            return;
        }
        state[index] = 1;

        if (typeof plugin.isReady !== 'function') {
            errors.push(plugin.id + ': readiness check is missing');
        } else if (plugin.isReady() !== true) {
            errors.push(plugin.id + ': required API is unavailable');
        }

        if (!isArray(requirements)) {
            errors.push(plugin.id + ': requires must be an array');
        } else {
            for (j = 0; j < requirements.length; j++) {
                dependency = requirements[j];
                if (!dependency || typeof dependency !== 'object' ||
                    typeof dependency.id !== 'string' || dependency.id === '') {
                    errors.push(plugin.id + ': invalid dependency declaration');
                    continue;
                }
                for (key in dependency) {
                    if (Object.prototype.hasOwnProperty.call(dependency, key) && key !== 'id') {
                        errors.push(plugin.id + ': unsupported dependency field "' + key + '"');
                    }
                }
                dependencyIndex = find(dependency.id);
                if (dependencyIndex === -1) {
                    errors.push(plugin.id + ': ' + dependency.id + ' is not registered or not loaded');
                } else if (dependencyIndex === -2) {
                    errors.push('Duplicate plugin ID: ' + dependency.id);
                } else {
                    visit(dependencyIndex, path + ' -> ' + dependency.id);
                }
            }
        }
        state[index] = 2;
    }

    if (!isArray(plugins)) {
        errors.push('Plugin registry is not an array');
    } else if (plugins.length === 0) {
        errors.push('No plugins are registered; they may not be loaded or may not support the registry');
    } else {
        for (i = 0; i < plugins.length; i++) {
            if (!plugins[i] || typeof plugins[i].id !== 'string' || plugins[i].id === '') {
                errors.push('Invalid plugin metadata at position ' + i);
            } else if (find(plugins[i].id) === -2) {
                if (!state[i]) {
                    errors.push('Duplicate plugin ID: ' + plugins[i].id);
                    for (k = i; k < plugins.length; k++) {
                        if (plugins[k] && plugins[k].id === plugins[i].id) state[k] = 2;
                    }
                }
            } else {
                visit(i, plugins[i].id);
            }
        }
    }
    report(errors);
    return errors.length === 0;
}

function getPluginStatusList(plugins) {
    var status = [];
    var plugin, i;

    if (typeof plugins === 'undefined') plugins = WinIBWPlugins;
    if (Object.prototype.toString.call(plugins) !== '[object Array]') {
        activeWindow.appendMessage('Plug-in-Register ist kein Array.', 1);
        return null;
    }

    for (i = 0; i < plugins.length; i++) {
        plugin = plugins[i];
        if (!plugin || typeof plugin.id !== 'string' || plugin.id === '') {
            activeWindow.appendMessage('Ungültiger Plug-in-Eintrag an Position ' + i + '.', 1);
            return null;
        }
        status.push({
            id: plugin.id,
            installed: typeof plugin.isReady === 'function' ? plugin.isReady() === true : null
        });
    }
    return status;
}

function __dependenciesGetWinIBWPlugins() {
    utility.sentDataToDialog(WinIBWPlugins.join(','));
}

if (Object.prototype.toString.call(WinIBWPlugins) === '[object Array]') {
    _removePreviouslyCheckedPlugins(WinIBWPlugins, WinIBWPreviousPlugins);
    WinIBWPlugins.push({
        id: 'dependencies',
        requires: [],
        isReady: function () {
            return typeof checkDependencies === 'function' &&
                typeof getPluginStatusList === 'function';
        }
    });
    WinIBWPreviousPlugins = WinIBWPlugins.slice(0);
}
checkDependencies();
