var customKey = '##custom-sql##';

// All UI strings for supported languages.
// English is the fallback for any unsupported locale.
var translations = {
    en: {
        sqlPlaceholder: 'Enter SQL query...',
        executeQuery: 'Execute',
        prevPage: 'Prev',
        nextPage: 'Next',
        pageInfo: 'Page {current} of {totalPages} · {total} records',
        noData: 'No data',
        customSql: 'Custom SQL Query',
        loadTableError: 'Failed to load table list: ',
        loadTableNotArray: 'Failed to load table list: response is not an array',
        invalidIndex: 'Invalid index: ',
        loadDataError: 'Failed to load data: ',
        loadDataNotArray: 'Returned row data is not an array',
        loadDataException: 'Error loading data: ',
        stackInfo: '\n\nStack trace:\n',
    },
    zh: {
        sqlPlaceholder: '请输入 SQL 查询语句...',
        executeQuery: '执行查询',
        prevPage: '上一页',
        nextPage: '下一页',
        pageInfo: '第 {current} 页 / 共 {totalPages} 页 / {total} 条',
        noData: '暂无数据',
        customSql: 'SQL 自定义查询',
        loadTableError: '加载表列表失败: ',
        loadTableNotArray: '加载表列表失败: 返回的数据不是数组',
        invalidIndex: '无效的索引: ',
        loadDataError: '加载数据失败: ',
        loadDataNotArray: '返回的行数据不是数组',
        loadDataException: '加载数据时发生错误: ',
        stackInfo: '\n\n堆栈信息:\n',
    },
    ru: {
        sqlPlaceholder: 'Введите SQL запрос...',
        executeQuery: 'Выполнить',
        prevPage: 'Назад',
        nextPage: 'Вперёд',
        pageInfo: 'Стр. {current} / {totalPages} · Записей: {total}',
        noData: 'Нет данных',
        customSql: 'Произвольный SQL запрос',
        loadTableError: 'Не удалось загрузить список таблиц: ',
        loadTableNotArray: 'Не удалось загрузить список таблиц: ответ не является массивом',
        invalidIndex: 'Неверный индекс: ',
        loadDataError: 'Не удалось загрузить данные: ',
        loadDataNotArray: 'Возвращённые данные строк не являются массивом',
        loadDataException: 'Ошибка при загрузке данных: ',
        stackInfo: '\n\nСтек вызовов:\n',
    },
    uk: {
        sqlPlaceholder: 'Введіть SQL запит...',
        executeQuery: 'Виконати',
        prevPage: 'Назад',
        nextPage: 'Вперед',
        pageInfo: 'Стор. {current} / {totalPages} · Записів: {total}',
        noData: 'Немає даних',
        customSql: 'Довільний SQL запит',
        loadTableError: 'Не вдалося завантажити список таблиць: ',
        loadTableNotArray: 'Не вдалося завантажити список таблиць: відповідь не є масивом',
        invalidIndex: 'Невірний індекс: ',
        loadDataError: 'Не вдалося завантажити дані: ',
        loadDataNotArray: 'Повернуті дані рядків не є масивом',
        loadDataException: 'Помилка при завантаженні даних: ',
        stackInfo: '\n\nСтек викликів:\n',
    },
};

// Resolves locale from navigator as a fallback (used before backend is available).
function getLocaleFromBrowser() {
    var lang = (navigator.language || 'en').split('-')[0].toLowerCase();
    return translations[lang] ? lang : 'en';
}

try {
    var app = new Vue({
        el: '#app',
        data: {
            locale: getLocaleFromBrowser(),
            currentNodeName: '',
            treeNodes: [],
            sqlInput: 'select * from xxxxx limit 10',
        },
        computed: {
            i18n: function () {
                return translations[this.locale] || translations['en'];
            },
        },
        mounted: async function () {
            that = this;

            // Load locale from the backend first so all subsequent UI is correct.
            try {
                var locale = await chrome.webview.hostObjects.external.GetLocale();
                if (locale && translations[locale]) {
                    that.locale = locale;
                }
            } catch (e) {
                // Keep the browser-detected locale as fallback.
            }

            var tableNames = JSON.parse(await chrome.webview.hostObjects.external.GetTableNames());
            try {
                if (Object.prototype.toString.call(tableNames) === '[object Array]') {
                    var treeNodes = tableNames.map(function (tableName) {
                        return that.genNodeInfo(false, tableName, tableName);
                    });
                    treeNodes.push(that.genNodeInfo(true, customKey, that.i18n.customSql));
                    that.treeNodes = treeNodes;
                    if (tableNames.length > 0) {
                        that.sqlInput = 'select * from ' + tableNames[0] + ' limit 10';
                    }
                } else {
                    alert(that.i18n.loadTableNotArray);
                }
            } catch (error) {
                alert(that.i18n.loadTableError + error.message + that.i18n.stackInfo + error.stack);
            }
        },
        methods: {
            genNodeInfo: function (isCustom, tableName, label) {
                return {
                    isCustom: isCustom,
                    name: tableName,
                    label: label,
                    expanded: isCustom,
                    data: undefined,
                    columns: [],
                    total: 0,
                    currentPage: 1,
                    pageSize: 10,
                };
            },

            // Returns the formatted page info string with values substituted.
            tPageInfo: function (current, totalPages, total) {
                return this.i18n.pageInfo
                    .replace('{current}', current)
                    .replace('{totalPages}', totalPages)
                    .replace('{total}', total);
            },

            /**
             * Toggle a tree node's expanded/collapsed state.
             * @param {Object} treeNode - The tree node object
             * @param {number} index - Index in the treeNodes array
             */
            toggleNode: function (treeNode, index) {
                var that = this;
                that.currentNodeName = treeNode['name'];
                treeNode['expanded'] = !treeNode['expanded'];

                if (treeNode.isCustom) {
                    return;
                }
                if (index < 0 || index >= this.treeNodes.length) {
                    alert(that.i18n.invalidIndex + index);
                    return;
                }
                if (treeNode.data === undefined) {
                    that.reloadTableData(treeNode, index);
                }
            },
            reloadTableData: async function (treeNode, index) {
                that = this;
                treeNode.total = await chrome.webview.hostObjects.external.GetTableRecordCount(treeNode.name);
                treeNode.columns = JSON.parse(await chrome.webview.hostObjects.external.GetTableColumns(treeNode.name));

                var sqlQuery = "SELECT * FROM " + treeNode.name + " LIMIT " + treeNode.pageSize;
                await that.renderTableData(sqlQuery, index);
            },
            renderTableData: async function (sqlQuery, index) {
                if (index < 0 || index >= this.treeNodes.length) {
                    alert(that.i18n.invalidIndex + index);
                    return;
                }
                var data = await that.getTableData(sqlQuery);
                var columns = [];
                if (data && data.length > 0) {
                    columns = Object.keys(data[0]);
                }
                Vue.set(that.treeNodes[index], "data", data);
                Vue.set(that.treeNodes[index], "columns", columns);
            },
            getTableData: async function (sqlQuery) {
                that.showLoading();
                try {
                    var res = JSON.parse(await chrome.webview.hostObjects.external.LoadTableData(sqlQuery, false));
                    if (res.status && Array.isArray(res.data)) {
                        return res.data;
                    } else {
                        alert(that.i18n.loadDataError + (res.message || that.i18n.loadDataNotArray));
                    }
                } catch (error) {
                    alert(that.i18n.loadDataException + error.message + that.i18n.stackInfo + error.stack);
                } finally {
                    that.hideLoading();
                }
                return [];
            },
            getRenderData: function (treeNode) {
                if (treeNode.isCustom) {
                    return treeNode.data;
                }
                return treeNode.data.slice((treeNode.currentPage - 1) * treeNode.pageSize, treeNode.currentPage * treeNode.pageSize);
            },
            renderPage: async function (treeNode, index, page) {
                treeNode.currentPage = page;
                var sqlQuery = "SELECT * FROM " + treeNode.name + " LIMIT " + treeNode.pageSize + " OFFSET " + (treeNode.currentPage - 1) * treeNode.pageSize;
                await that.renderTableData(sqlQuery, index);
            },
            changePageSize: async function (treeNode, index, pageSize) {
                treeNode.currentPage = 1;
                treeNode.pageSize = pageSize;
                var sqlQuery = "SELECT * FROM " + treeNode.name + " LIMIT " + treeNode.pageSize + " OFFSET " + (treeNode.currentPage - 1) * treeNode.pageSize;
                await that.renderTableData(sqlQuery, index);
            },

            /**
             * Calculates the visible page range for pagination controls.
             * @param {Object} node - The pagination node object
             * @returns {Array} Array of page numbers and '...' separators
             */
            visiblePages: function (node) {
                const totalPages = Math.ceil(node.total / node.pageSize);
                const currentPage = node.currentPage;
                const range = [];

                if (totalPages <= 5) {
                    for (let i = 1; i <= totalPages; i++) {
                        range.push(i);
                    }
                } else {
                    let start = Math.max(1, currentPage - 2);
                    let end = Math.min(totalPages, currentPage + 2);

                    if (start > 1) {
                        range.push(1);
                        if (start > 2) {
                            range.push('...');
                        }
                    }

                    for (let i = start; i <= end; i++) {
                        range.push(i);
                    }

                    if (end < totalPages) {
                        if (end < totalPages - 1) {
                            range.push('...');
                        }
                        range.push(totalPages);
                    }
                }

                return range;
            },

            showLoading: function () {
                // document.getElementById('loading').style.display = 'block';
            },
            hideLoading: function () {
                // document.getElementById('loading').style.display = 'none';
            }
        },
    });
}
catch (error) {
    var _i18n = translations[getLocaleFromBrowser()];
    alert(_i18n.loadTableError + error.message + _i18n.stackInfo + error.stack);
}
