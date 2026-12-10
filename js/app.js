// js/app.js
class MSFApp {
    constructor() {
        this.archive = [];
        this.auditCounter = 1;
        this.currentSearchTerm = '';
        this.currentCodes = {
            msfCode: null,
            auditNumber: null
        };
        this.currentOperator = {
            callsign: null,
            dsid: null,
            service: null,
            serviceAbbr: null,
            unit: null,
            unitAbbr: null
        };
        this.init();
    }

    init() {
        this.loadArchiveFromLocalStorage();
        this.setupEventListeners();
        this.setupAnimations();
        this.updateQRInfoDisplay();
    }

    loadArchiveFromLocalStorage() {
        const savedArchive = localStorage.getItem('msfArchive');

        if (savedArchive) {
            try {
                const parsedArchive = JSON.parse(savedArchive);

                if (!Array.isArray(parsedArchive)) {
                    throw new TypeError('Некорректная структура локального архива: ожидается массив записей.');
                }

                this.archive = parsedArchive;
                const lastArchiveId = this.archive.reduce((maxId, entry) => {
                    const entryId = Number(entry?.auditId ?? entry?.id);
                    return Number.isFinite(entryId) ? Math.max(maxId, entryId) : maxId;
                }, 0);

                this.auditCounter = lastArchiveId + 1;
            } catch (error) {
                console.error('Локальный архив MSF не загружен:', error);
                this.archive = [];
                this.auditCounter = 1;
            }
        }

        this.updateArchiveButton();
    }

    saveArchiveToLocalStorage() {
        localStorage.setItem('msfArchive', JSON.stringify(this.archive));
    }

    setupEventListeners() {
        document.getElementById('generate-msf-code').addEventListener('click', () => {
            if (this.validateOperatorData()) {
                this.generateMSFCode();
            }
        });

        document.getElementById('generate-audit-number').addEventListener('click', () => {
            if (this.validateOperatorData()) {
                this.generateAuditNumber();
            }
        });

        document.getElementById('generate-both').addEventListener('click', () => {
            if (this.validateOperatorData()) {
                this.generateBothCodes();
            }
        });

        document.getElementById('register-btn').addEventListener('click', () => {
            this.registerOperator();
        });

        document.getElementById('access-code-input').addEventListener('keydown', (event) => {
            if (event.key === 'Enter') {
                this.handleAccessCode(event.target.value.trim());
                event.target.value = '';
            }
        });

        document.getElementById('clear-archive').addEventListener('click', () => {
            this.clearArchive();
        });

        document.getElementById('close-archive').addEventListener('click', () => {
            this.closeArchiveWindow();
        });

        document.getElementById('callsign').addEventListener('input', () => this.updateQRInfoDisplay());
        document.getElementById('dsid').addEventListener('input', () => this.updateQRInfoDisplay());
        document.querySelectorAll('input[name="service"]').forEach(radio => {
            radio.addEventListener('change', () => this.updateQRInfoDisplay());
        });
        document.querySelectorAll('input[name="unit"]').forEach(radio => {
            radio.addEventListener('change', () => this.updateQRInfoDisplay());
        });

        this.archiveButton = document.createElement('button');
        this.archiveButton.id = 'archive-button';
        this.archiveButton.className = 'archive-btn hidden';
        this.archiveButton.innerHTML = 'АРХИВ ЗАПИСЕЙ';
        this.archiveButton.addEventListener('click', () => this.showArchiveWindow());
        document.body.appendChild(this.archiveButton);
        this.updateArchiveButton();
    }

    validateOperatorData() {
        const callsign = document.getElementById('callsign').value.trim();
        const dsid = document.getElementById('dsid').value.trim();
        const selectedService = document.querySelector('input[name="service"]:checked');
        const selectedUnit = document.querySelector('input[name="unit"]:checked');

        if (!callsign) {
            this.showNotification('Укажите позывной оперативника.', 'warning');
            return false;
        }
        if (!this.validateCallsign(callsign)) {
            this.showNotification('Позывной должен содержать от 2 до 8 букв кириллицы. Цифры не допускаются.', 'warning');
            return false;
        }
        if (!dsid) {
            this.showNotification('Укажите DS-ID оперативника.', 'warning');
            return false;
        }
        if (!selectedService) {
            this.showNotification('Не указана корпусная принадлежность.', 'warning');
            return false;
        }
        if (!selectedUnit) {
            this.showNotification('Не указано формирование либо отсутствие назначения.', 'warning');
            return false;
        }

        this.currentOperator.callsign = callsign;
        this.currentOperator.dsid = dsid;
        this.currentOperator.serviceAbbr = selectedService.value;
        this.currentOperator.service = selectedService.getAttribute('data-name');
        this.currentOperator.unitAbbr = selectedUnit.value;
        this.currentOperator.unit = selectedUnit.getAttribute('data-name');

        return true;
    }

    validateCallsign(callsign) {
        const regex = /^[А-Яа-яёЁ]{2,8}$/;
        return regex.test(callsign);
    }

    getMaskedDsid(dsid) {
        if (!dsid || dsid.length < 4) return '****';
        return '****' + dsid.slice(-4);
    }

    updateQRInfoDisplay() {
        const callsign = document.getElementById('callsign').value.trim() || '—';
        const dsid = document.getElementById('dsid').value.trim();
        const maskedDsid = dsid ? this.getMaskedDsid(dsid) : '—';
        const selectedService = document.querySelector('input[name="service"]:checked');
        const serviceAbbr = selectedService ? selectedService.value : '—';
        const selectedUnit = document.querySelector('input[name="unit"]:checked');
        const unitAbbr = selectedUnit ? selectedUnit.value : '—';

        document.getElementById('qr-callsign').textContent = callsign;
        document.getElementById('qr-dsid-masked').textContent = maskedDsid;
        document.getElementById('qr-service-abbr').textContent = serviceAbbr;
        document.getElementById('qr-unit-abbr').textContent = unitAbbr;

        if (this.currentCodes.msfCode) {
            document.getElementById('qr-msf-code').textContent = this.currentCodes.msfCode;
        }
        if (this.currentCodes.auditNumber) {
            document.getElementById('qr-audit-number').textContent = this.currentCodes.auditNumber;
        }
    }

    generateMSFCode() {
        const msfCode = CodeGenerator.generateMSFCode();
        this.currentCodes.msfCode = msfCode;

        this.animateCodeDisplay('msf-code', msfCode);
        document.getElementById('msf-timestamp').textContent = new Date().toLocaleString('ru-RU');
        document.getElementById('qr-msf-code').textContent = msfCode;

        this.addToArchive('MSF_CODE', msfCode, null);

        if (this.currentCodes.msfCode && this.currentCodes.auditNumber) {
            this.updateQRCode();
        }

        this.showNotification('Код MSF сформирован.', 'success');
    }

    generateAuditNumber() {
        const auditNumber = CodeGenerator.generateAuditNumber();
        this.currentCodes.auditNumber = auditNumber;

        this.animateCodeDisplay('audit-number', auditNumber);
        document.getElementById('audit-timestamp').textContent = new Date().toLocaleString('ru-RU');
        document.getElementById('qr-audit-number').textContent = auditNumber;

        this.addToArchive('AUDIT_MSF', auditNumber, null);

        if (this.currentCodes.msfCode && this.currentCodes.auditNumber) {
            this.updateQRCode();
        }

        this.showNotification('Номер аудита MSF сформирован.', 'success');
    }

    generateBothCodes() {
        const codes = CodeGenerator.generateBothCodes();
        this.currentCodes = codes;

        this.animateCodeDisplay('msf-code', codes.msfCode);
        document.getElementById('msf-timestamp').textContent = new Date().toLocaleString('ru-RU');
        document.getElementById('qr-msf-code').textContent = codes.msfCode;

        this.animateCodeDisplay('audit-number', codes.auditNumber);
        document.getElementById('audit-timestamp').textContent = new Date().toLocaleString('ru-RU');
        document.getElementById('qr-audit-number').textContent = codes.auditNumber;

        this.updateQRCode();

        this.addToArchive('BOTH_CODES', `${codes.msfCode} | ${codes.auditNumber}`, null);

        this.showNotification('Код MSF и номер аудита сформированы.', 'success');
    }

    async registerOperator() {
        if (!this.validateOperatorData()) {
            return;
        }

        if (!this.currentCodes.msfCode || !this.currentCodes.auditNumber) {
            this.showNotification('Для оформления регистрационной сводки предварительно сформируйте оба кода: MSF и аудит.', 'warning');
            return;
        }

        const callsign = this.currentOperator.callsign;
        const dsidFull = this.currentOperator.dsid;
        const dsidMasked = this.getMaskedDsid(dsidFull);
        const msfCode = this.currentCodes.msfCode;
        const auditNumber = this.currentCodes.auditNumber;
        const serviceAbbr = this.currentOperator.serviceAbbr;
        const unitAbbr = this.currentOperator.unitAbbr;

        const clipboardText = `${callsign} | ${dsidMasked} | ${msfCode} | ${auditNumber} | ${serviceAbbr} | ${unitAbbr}`;

        const qrCanvas = document.getElementById('qr-code');
        if (!qrCanvas) {
            this.showNotification('Элемент QR-кода не обнаружен.', 'error');
            return;
        }

        try {
            // Build the QR from the values validated immediately above.
            await CodeGenerator.generateQRCodeWithText(clipboardText);

            const blob = await new Promise((resolve, reject) => {
                qrCanvas.toBlob(result => {
                    if (result) {
                        resolve(result);
                    } else {
                        reject(new Error('Не удалось сформировать изображение QR-кода.'));
                    }
                }, 'image/png');
            });

            await navigator.clipboard.write([
                new ClipboardItem({
                    [blob.type]: blob
                })
            ]);

            try {
                await navigator.clipboard.writeText(clipboardText);
            } catch (textError) {
                console.warn('Текстовая сводка не скопирована; QR-изображение скопировано.');
            }

            this.showNotification('Регистрационная сводка скопирована в буфер обмена.', 'success');

            this.addToArchive('REGISTRATION',
                `${callsign} | ${serviceAbbr} | ${unitAbbr} | ${msfCode} | ${auditNumber}`,
                callsign);

        } catch (error) {
            console.error('Не удалось скопировать регистрационные данные:', error);

            try {
                await navigator.clipboard.writeText(clipboardText);
                this.showNotification('QR-изображение не скопировано. Текстовая сводка скопирована.', 'warning');
                this.addToArchive('REGISTRATION',
                    `${callsign} | ${serviceAbbr} | ${unitAbbr} | ${msfCode} | ${auditNumber}`,
                    callsign);
            } catch (textError) {
                this.showNotification('Копирование не выполнено. Проверьте разрешения браузера.', 'error');
            }
        }
    }

    updateQRCode() {
        if (this.currentCodes.msfCode && this.currentCodes.auditNumber) {
            const callsign = this.currentOperator.callsign || 'OPERATOR';
            const dsidMasked = this.currentOperator.dsid ? this.getMaskedDsid(this.currentOperator.dsid) : '****';
            const serviceAbbr = this.currentOperator.serviceAbbr || 'NONE';
            const unitAbbr = this.currentOperator.unitAbbr || 'NONE';

            const qrText = `${callsign} | ${dsidMasked} | ${this.currentCodes.msfCode} | ${this.currentCodes.auditNumber} | ${serviceAbbr} | ${unitAbbr}`;

            CodeGenerator.generateQRCodeWithText(qrText)
                .then(() => {
                    this.showNotification('QR-код регистрационной сводки обновлён.', 'success');
                })
                .catch(error => {
                    console.error('Ошибка формирования QR-кода:', error);
                    this.showNotification('Не удалось сформировать QR-код.', 'error');
                });
        }
    }

    addToArchive(type, code, callsign) {
        const now = new Date();
        const timestamp = now.toLocaleString('ru-RU');
        const operatorInfo = callsign || this.currentOperator.callsign || 'UNKNOWN';

        const logEntry = {
            id: this.auditCounter,
            timestamp,
            type,
            code,
            operator: operatorInfo,
            service: this.currentOperator.serviceAbbr || null,
            unit: this.currentOperator.unitAbbr || null,
            auditId: this.auditCounter++
        };

        this.archive.push(logEntry);
        this.updateArchiveButton();
        this.saveArchiveToLocalStorage();
    }

    updateArchiveButton() {
        if (this.archiveButton) {
            this.archiveButton.innerHTML = `АРХИВ ЗАПИСЕЙ (${this.archive.length})`;
        }
        const archiveCountSpan = document.getElementById('archive-count');
        if (archiveCountSpan) {
            archiveCountSpan.textContent = `(${this.archive.length})`;
        }
    }

    animateCodeDisplay(elementId, code) {
        const element = document.getElementById(elementId);
        element.style.opacity = '0';
        element.style.transform = 'scale(0.8)';

        setTimeout(() => {
            element.textContent = code;
            element.style.transition = 'all 0.3s ease';
            element.style.opacity = '1';
            element.style.transform = 'scale(1)';
        }, 150);
    }

    handleAccessCode(code) {
        let level, color, message;

        switch(code) {
            case "GAMMAC-917230485619827364012398172034-TACOPS":
                level = "Γ-GAMMA";
                color = "gamma";
                message = "Код допуска принят. Уровень Γ-GAMMA установлен.";
                this.archiveButton.classList.add('hidden');
                break;
            case "BETACX-042918637561290837465120934576-CMDOPS":
                level = "Β-BETA";
                color = "beta";
                message = "Код допуска принят. Уровень Β-BETA установлен.";
                this.archiveButton.classList.add('hidden');
                break;
            case "ALPHAC-781296540128399317460325120458-GENCOM":
                level = "Α-ALPHA";
                color = "alpha";
                message = "Код допуска принят. Уровень Α-ALPHA установлен. Доступ к архиву предоставлен.";
                this.archiveButton.classList.remove('hidden');
                break;
            default:
                level = "Δ-DELTA";
                color = "delta";
                message = "Код допуска не принят. Установлен уровень Δ-DELTA.";
                this.archiveButton.classList.add('hidden');
        }

        this.updateAccessLevel(level, color);
        this.showNotification(message, color === 'delta' ? 'warning' : 'success');
    }

    updateAccessLevel(level, color) {
        const accessLevel = document.getElementById('access-level');
        accessLevel.textContent = level;
        accessLevel.className = `access-level ${color}`;
    }

    showArchiveWindow() {
        const archiveWindow = document.getElementById('archive-window');
        const archiveLog = document.getElementById('archive-log');
        const modalHeader = document.querySelector('#archive-window .modal-header');

        const existingSearch = document.querySelector('.archive-search');
        const existingExport = document.querySelector('.btn-export');
        if (existingSearch) existingSearch.remove();
        if (existingExport) existingExport.remove();

        const searchInput = document.createElement('input');
        searchInput.type = 'text';
        searchInput.placeholder = 'ПОИСК ПО КОДУ, ТИПУ ОПЕРАЦИИ, ДАТЕ ИЛИ ПОЗЫВНОМУ';
        searchInput.className = 'archive-search';
        searchInput.value = this.currentSearchTerm;
        searchInput.addEventListener('input', (e) => {
            this.currentSearchTerm = e.target.value;
            this.filterArchive();
        });

        const exportBtn = document.createElement('button');
        exportBtn.textContent = 'ВЫГРУЗИТЬ JSON';
        exportBtn.className = 'btn-export';
        exportBtn.addEventListener('click', () => this.exportArchive());

        const modalControls = modalHeader.querySelector('.modal-controls');
        modalControls.insertBefore(exportBtn, modalControls.firstChild);
        modalHeader.insertBefore(searchInput, modalControls);

        if (this.archive.length === 0) {
            archiveLog.innerHTML = `
                <div class="empty-archive">
                    <p>В локальном архиве отсутствуют регистрационные записи.</p>
                </div>
            `;
        } else {
            this.renderArchiveTable();
        }

        archiveWindow.classList.remove('hidden');
    }

    renderArchiveTable() {
        const archiveLog = document.getElementById('archive-log');

        let filteredArchive = this.archive;
        if (this.currentSearchTerm) {
            const term = this.currentSearchTerm.toLowerCase();
            filteredArchive = this.archive.filter(entry =>
                entry.code.toLowerCase().includes(term) ||
                entry.type.toLowerCase().includes(term) ||
                entry.timestamp.toLowerCase().includes(term) ||
                (entry.operator && entry.operator.toLowerCase().includes(term))
            );
        }

        const sorted = [...filteredArchive].reverse();

        if (sorted.length === 0) {
            archiveLog.innerHTML = `
                <div class="empty-archive">
                    <p>По заданному критерию записи не обнаружены.</p>
                    <p>Критерий поиска: «${this.escapeHtml(this.currentSearchTerm)}».</p>
                </div>
            `;
            return;
        }

        const table = document.createElement('table');
        table.className = 'archive-table';

        table.innerHTML = `
            <thead>
                <tr>
                    <th style="width: 40px;">№</th>
                    <th style="width: 140px;">ДАТА И ВРЕМЯ</th>
                    <th style="width: 110px;">ОПЕРАЦИЯ</th>
                    <th style="width: 110px;">ПОЗЫВНОЙ</th>
                    <th>РЕГИСТРАЦИОННЫЕ ДАННЫЕ</th>
                </tr>
            </thead>
            <tbody>
                ${sorted.map((entry, idx) => {
                    let badgeClass = '';
                    let badgeText = '';
                    switch(entry.type) {
                        case 'MSF_CODE':
                            badgeClass = 'badge-msf';
                            badgeText = 'КОД MSF';
                            break;
                        case 'AUDIT_MSF':
                            badgeClass = 'badge-audit';
                            badgeText = 'АУДИТ MSF';
                            break;
                        case 'BOTH_CODES':
                            badgeClass = 'badge-both';
                            badgeText = 'ОБА КОДА';
                            break;
                        case 'REGISTRATION':
                            badgeClass = 'badge-reg';
                            badgeText = 'РЕГИСТРАЦИЯ';
                            break;
                        default:
                            badgeClass = 'badge-msf';
                            badgeText = entry.type;
                    }
                    return `
                        <tr data-entry-id="${entry.id}">
                            <td>${sorted.length - idx}</td>
                            <td>${this.escapeHtml(entry.timestamp)}</td>
                            <td><span class="badge-type ${badgeClass}">${badgeText}</span></td>
                            <td>${this.escapeHtml(entry.operator || '—')}</td>
                            <td class="code-cell">${this.escapeHtml(entry.code)}</td>
                        </tr>
                    `;
                }).join('')}
            </tbody>
        `;

        archiveLog.innerHTML = '';
        archiveLog.appendChild(table);

        const rows = table.querySelectorAll('tbody tr');
        rows.forEach(row => {
            row.addEventListener('click', (e) => {
                const codeCell = row.querySelector('.code-cell');
                if (codeCell) {
                    const code = codeCell.textContent;
                    navigator.clipboard.writeText(code).then(() => {
                        this.showNotification('Код скопирован в буфер обмена.', 'success');
                    }).catch(() => {
                        this.showNotification('Не удалось скопировать код.', 'error');
                    });
                }
            });
        });
    }

    filterArchive() {
        this.renderArchiveTable();
    }

    exportArchive() {
        if (this.archive.length === 0) {
            this.showNotification('Экспорт не выполнен: локальный архив не содержит записей.', 'warning');
            return;
        }

        const exportData = {
            exportDate: new Date().toLocaleString('ru-RU'),
            totalEntries: this.archive.length,
            entries: this.archive
        };

        const dataStr = JSON.stringify(exportData, null, 2);
        const blob = new Blob([dataStr], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `msf-archive-${Date.now()}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        this.showNotification(`Экспортировано записей: ${this.archive.length}.`, 'success');
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    clearArchive() {
        if (confirm('Удалить все записи локального архива? Операция не может быть отменена.')) {
            this.archive = [];
            this.auditCounter = 1;
            this.currentSearchTerm = '';
            this.updateArchiveButton();
            this.saveArchiveToLocalStorage();
            this.showNotification('Локальный архив очищен.', 'success');
            this.closeArchiveWindow();
        }
    }

    closeArchiveWindow() {
        document.getElementById('archive-window').classList.add('hidden');
        this.currentSearchTerm = '';
    }

    showNotification(message, type = 'info') {
        const notification = document.getElementById('notification');
        notification.textContent = message;
        notification.className = `notification ${type}`;
        notification.classList.remove('hidden');

        setTimeout(() => {
            notification.style.transition = 'all 0.3s ease';
            notification.style.opacity = '1';
            notification.style.transform = 'translateX(0)';
        }, 10);

        setTimeout(() => {
            notification.style.opacity = '0';
            notification.style.transform = 'translateX(100%)';
            setTimeout(() => notification.classList.add('hidden'), 300);
        }, 4000);
    }

    setupAnimations() {
        const panel = document.querySelector('.panel');
        panel.style.opacity = '0';
        panel.style.transform = 'translateY(20px)';

        setTimeout(() => {
            panel.style.transition = 'all 0.5s ease';
            panel.style.opacity = '1';
            panel.style.transform = 'translateY(0)';
        }, 200);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    window.msfApp = new MSFApp();
});
