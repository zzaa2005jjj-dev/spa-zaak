const { app, BrowserWindow, Menu, dialog, ipcMain } = require('electron');

console.log('Electron app loaded:', !!app);
console.log('App type:', typeof app);

if (!app) {
    console.error('Electron app is not available');
    process.exit(1);
}
const path = require('path');
const fs = require('fs');
const os = require('os');

let mainWindow;
const isDev = require.main === module;

function createWindow() {
    const windowConfig = {
        width: 1400,
        height: 900,
        minWidth: 1200,
        minHeight: 700,
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            nodeIntegration: false,
            contextIsolation: true,
            enableRemoteModule: false
        },
        title: 'منتجع صحي - نظام إدارة فاخر',
        show: false,
        backgroundColor: '#F5F1ED'
    };
    
    const iconPath = path.join(__dirname, 'logo.ico');
    if (fs.existsSync(iconPath)) {
        windowConfig.icon = iconPath;
    }
    
    mainWindow = new BrowserWindow(windowConfig);

    const indexPath = path.join(__dirname, 'index.html');
    
    mainWindow.loadFile(indexPath).catch(err => {
        console.error('Failed to load index.html:', err);
        mainWindow.loadURL(`data:text/html,<h1>خطأ في تحميل التطبيق</h1><p>${err.message}</p>`);
    });

    if (isDev) {
        mainWindow.webContents.openDevTools();
    }

    mainWindow.webContents.on('did-fail-load', () => {
        console.error('Failed to load content');
        mainWindow.webContents.reloadIgnoringCache();
    });

    mainWindow.webContents.on('crashed', () => {
        console.error('Renderer process crashed');
        dialog.showErrorBox('خطأ', 'حدث خطأ في التطبيق. يرجى إعادة التشغيل.');
    });

    mainWindow.webContents.on('unresponsive', () => {
        console.warn('Renderer process unresponsive');
    });

    mainWindow.once('ready-to-show', () => {
        mainWindow.show();
    });

    mainWindow.on('closed', () => {
        mainWindow = null;
    });

    mainWindow.removeMenu();
}

function createMenu() {
    const template = [
        {
            label: 'ملف',
            submenu: [
                {
                    label: 'خروج',
                    accelerator: 'Ctrl+Q',
                    click: () => {
                        app.quit();
                    }
                }
            ]
        },
        {
            label: 'عرض',
            submenu: [
                {
                    label: 'إعادة تحميل',
                    accelerator: 'Ctrl+R',
                    click: () => {
                        if (mainWindow) mainWindow.reload();
                    }
                },
                {
                    label: 'تصغير',
                    accelerator: 'Ctrl+M',
                    click: () => {
                        if (mainWindow) mainWindow.minimize();
                    }
                },
                {
                    label: 'تكبير',
                    accelerator: 'F11',
                    click: () => {
                        if (mainWindow) {
                            mainWindow.isMaximized() ? mainWindow.unmaximize() : mainWindow.maximize();
                        }
                    }
                }
            ]
        },
        {
            label: 'مساعدة',
            submenu: [
                {
                    label: 'حول البرنامج',
                    click: () => {
                        dialog.showMessageBox(mainWindow, {
                            type: 'info',
                            title: 'حول البرنامج',
                            message: 'منتجع صحي - نظام إدارة فاخر',
                            detail: 'نظام شامل لإدارة منتجع صحي يتضمن إدارة الخدمات، المصروفات، الفواتير، والحجوزات مع تقارير مالية متقدمة.',
                            buttons: ['حسناً']
                        });
                    }
                }
            ]
        }
    ];

    const menu = Menu.buildFromTemplate(template);
    Menu.setApplicationMenu(menu);
}

if (app) {
    if (process.defaultApp) {
        if (process.argv.length >= 2) {
            try {
                app.setAsDefaultProtocolClient('spa', process.execPath, [path.resolve(process.argv[1])]);
            } catch (e) {
                console.log('Protocol client registration failed:', e.message);
            }
        }
    } else {
        try {
            app.setAsDefaultProtocolClient('spa');
        } catch (e) {
            console.log('Protocol client registration failed:', e.message);
        }
    }

    try {
        app.on('ready', () => {
            createWindow();
            createMenu();
        });

        app.on('activate', () => {
            if (BrowserWindow.getAllWindows().length === 0) {
                createWindow();
            }
        });

        app.on('window-all-closed', () => {
            if (process.platform !== 'darwin') {
                app.quit();
            }
        });
    } catch (e) {
        console.error('Error setting up app event handlers:', e);
        process.exit(1);
    }
} else {
    console.error('Electron app is not available');
    process.exit(1);
}

// وظائف الطباعة
ipcMain.handle('print-document', async (event, { type, data }) => {
    try {
        const printWindow = new BrowserWindow({
            width: 800,
            height: 600,
            show: false,
            webPreferences: {
                nodeIntegration: false,
                contextIsolation: true
            }
        });

        let htmlContent = '';

        if (type === 'service') {
            htmlContent = generateServicePrintHTML(data);
        } else if (type === 'invoice') {
            htmlContent = generateInvoicePrintHTML(data);
        } else if (type === 'expense') {
            htmlContent = generateExpensePrintHTML(data);
        } else if (type === 'booking') {
            htmlContent = generateBookingPrintHTML(data);
        }

        printWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(htmlContent)}`);

        printWindow.webContents.on('did-finish-load', () => {
            printWindow.webContents.print({}, (success, errorType) => {
                if (!success) {
                    console.error('فشل في الطباعة:', errorType);
                }
                printWindow.close();
            });
        });

        return { success: true };
    } catch (error) {
        console.error('خطأ في الطباعة:', error);
        return { success: false, error: error.message };
    }
});

function generateServicePrintHTML(service) {
    return `
        <!DOCTYPE html>
        <html dir="rtl" lang="ar">
        <head>
            <meta charset="UTF-8">
            <title>سند خدمة</title>
            <style>
                @import url('https://fonts.googleapis.com/css2?family=Noto+Sans+Arabic:wght@300;400;500;600;700&display=swap');
                body {
                    font-family: 'Noto Sans Arabic', Arial, sans-serif;
                    padding: 20px;
                    direction: rtl;
                    text-rendering: optimizeLegibility;
                    -webkit-font-smoothing: antialiased;
                    margin: 0;
                }
                .container { max-width: 600px; margin: auto; border: 2px solid #d4af37; padding: 20px; }
                .header { text-align: center; border-bottom: 2px solid #d4af37; padding-bottom: 20px; margin-bottom: 20px; }
                .header h1 { color: #d4af37; margin: 0; font-weight: 700; }
                .section { margin: 20px 0; }
                .row { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin: 15px 0; }
                .item { border-bottom: 1px solid #e0e0e0; padding-bottom: 10px; }
                .label { color: #999; font-size: 12px; margin-bottom: 5px; font-weight: 500; }
                .value { font-weight: bold; color: #333; }
                .footer { text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid #e0e0e0; color: #999; font-size: 12px; }
                @media print {
                    body { margin: 0; }
                    .container { border: none; }
                }
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <h1><i class="fas fa-hotel"></i> منتجع صحي</h1>
                    <p>سند خدمة</p>
                </div>
                <div class="section">
                    <div class="row">
                        <div class="item">
                            <div class="label">اسم العميل</div>
                            <div class="value">${service.customerName}</div>
                        </div>
                        <div class="item">
                            <div class="label">رقم الهاتف</div>
                            <div class="value">${service.phone}</div>
                        </div>
                    </div>
                    <div class="row">
                        <div class="item">
                            <div class="label">نوع الخدمة</div>
                            <div class="value">${service.serviceType}</div>
                        </div>
                        <div class="item">
                            <div class="label">الموظف المنفذ</div>
                            <div class="value">${service.employee}</div>
                        </div>
                    </div>
                    <div class="row">
                        <div class="item">
                            <div class="label">المبلغ</div>
                            <div class="value" style="color: #d4af37; font-size: 18px;">${service.amount} د.إ</div>
                        </div>
                        <div class="item">
                            <div class="label">طريقة الدفع</div>
                            <div class="value">${service.paymentMethod}</div>
                        </div>
                    </div>
                    <div class="row">
                        <div class="item">
                            <div class="label">التاريخ والوقت</div>
                            <div class="value">${(() => {
                                let d = typeof service.date === 'number' ? new Date(service.date) : new Date(service.date);
                                const day = String(d.getDate()).padStart(2, '0');
                                const month = String(d.getMonth() + 1).padStart(2, '0');
                                const year = d.getFullYear();
                                let hours = d.getHours();
                                const minutes = String(d.getMinutes()).padStart(2, '0');
                                const hours12 = hours % 12 || 12;
                                const ampm = hours >= 12 ? 'م' : 'ص';
                                return `${day}/${month}/${year} ${hours12}:${minutes} ${ampm}`;
                            })()}</div>
                        </div>
                    </div>
                    ${service.notes ? `<div class="item">
                        <div class="label">ملاحظات</div>
                        <div class="value">${service.notes}</div>
                    </div>` : ''}
                    ${service.customCheckbox && service.customText ? `<div class="item">
                        <div class="label">نص إضافي</div>
                        <div class="value">${service.customText}</div>
                    </div>` : ''}
                </div>
                <div class="footer">
                    <p>شكراً على تعاملكم معنا</p>
                </div>
            </div>
        </body>
        </html>
    `;
}

function generateInvoicePrintHTML(invoice) {
    return `
        <!DOCTYPE html>
        <html dir="rtl" lang="ar">
        <head>
            <meta charset="UTF-8">
            <title>فاتورة #${invoice.invoiceNumber}</title>
            <style>
                @import url('https://fonts.googleapis.com/css2?family=Noto+Sans+Arabic:wght@300;400;500;600;700&display=swap');
                body {
                    font-family: 'Noto Sans Arabic', Arial, sans-serif;
                    padding: 20px;
                    direction: rtl;
                    text-rendering: optimizeLegibility;
                    -webkit-font-smoothing: antialiased;
                    margin: 0;
                }
                .invoice-container { max-width: 600px; margin: auto; border: 2px solid #d4af37; padding: 20px; }
                .invoice-header { text-align: center; border-bottom: 2px solid #d4af37; padding-bottom: 20px; margin-bottom: 20px; }
                .invoice-header h1 { color: #d4af37; margin: 0; font-weight: 700; }
                .invoice-number { color: #666; font-size: 12px; }
                .invoice-details { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin: 20px 0; }
                .detail-item { border-bottom: 1px solid #e0e0e0; padding-bottom: 10px; }
                .detail-label { color: #999; font-size: 12px; margin-bottom: 5px; }
                .detail-value { font-weight: bold; }
                .invoice-items { margin: 30px 0; }
                .invoice-items table { width: 100%; border-collapse: collapse; }
                .invoice-items th { background: #d4af37; color: white; padding: 10px; text-align: right; }
                .invoice-items td { padding: 10px; border-bottom: 1px solid #e0e0e0; }
                .invoice-total { text-align: left; margin-top: 20px; padding-top: 20px; border-top: 2px solid #d4af37; }
                .invoice-total .total-label { font-weight: bold; color: #666; }
                .invoice-total .total-amount { font-size: 24px; font-weight: bold; color: #d4af37; }
                .invoice-footer { text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid #e0e0e0; color: #999; font-size: 12px; }
                @media print {
                    body { margin: 0; }
                    .invoice-container { border: none; }
                }
            </style>
        </head>
        <body>
            <div class="invoice-container">
                <div class="invoice-header">
                    <h1><i class="fas fa-hotel"></i> منتجع صحي</h1>
                    <p class="invoice-number">فاتورة رقم: #${invoice.invoiceNumber}</p>
                </div>
                <div class="invoice-details">
                    <div class="detail-item">
                        <div class="detail-label">اسم العميل</div>
                        <div class="detail-value">${invoice.customerName}</div>
                    </div>
                    <div class="detail-item">
                        <div class="detail-label">التاريخ</div>
                        <div class="detail-value">${new Date(invoice.date).toLocaleDateString('ar-AE')}</div>
                    </div>
                    <div class="detail-item">
                        <div class="detail-label">الخدمة المقدمة</div>
                        <div class="detail-value">${invoice.service}</div>
                    </div>
                    <div class="detail-item">
                        <div class="detail-label">طريقة الدفع</div>
                        <div class="detail-value">${invoice.paymentMethod}</div>
                    </div>
                </div>
                <div class="invoice-items">
                    <table>
                        <thead>
                            <tr>
                                <th>الوصف</th>
                                <th>المبلغ</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr>
                                <td>${invoice.service}</td>
                                <td>${invoice.amount} د.إ</td>
                            </tr>
                        </tbody>
                    </table>
                </div>
                <div class="invoice-total">
                    <div class="total-label">المجموع النهائي:</div>
                    <div class="total-amount">${invoice.amount} د.إ</div>
                </div>
                <div class="invoice-footer">
                    <p>حالة الدفع: <strong>${invoice.status}</strong></p>
                    <p style="margin-top: 15px;">شكراً على تعاملكم معنا</p>
                </div>
            </div>
        </body>
        </html>
    `;
}

function generateExpensePrintHTML(expense) {
    return `
        <!DOCTYPE html>
        <html dir="rtl" lang="ar">
        <head>
            <meta charset="UTF-8">
            <title>سند مصروف</title>
            <style>
                @import url('https://fonts.googleapis.com/css2?family=Noto+Sans+Arabic:wght@300;400;500;600;700&display=swap');
                body {
                    font-family: 'Noto Sans Arabic', Arial, sans-serif;
                    padding: 20px;
                    direction: rtl;
                    text-rendering: optimizeLegibility;
                    -webkit-font-smoothing: antialiased;
                    margin: 0;
                }
                .container { max-width: 600px; margin: auto; border: 2px solid #d4af37; padding: 20px; }
                .header { text-align: center; border-bottom: 2px solid #d4af37; padding-bottom: 20px; margin-bottom: 20px; }
                .header h1 { color: #d4af37; margin: 0; font-weight: 700; }
                .section { margin: 20px 0; }
                .item { border-bottom: 1px solid #e0e0e0; padding-bottom: 15px; margin: 15px 0; }
                .label { color: #999; font-size: 12px; margin-bottom: 5px; font-weight: 500; }
                .value { font-weight: bold; color: #333; }
                .amount { color: #d4af37; font-size: 20px; }
                .footer { text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid #e0e0e0; color: #999; font-size: 12px; }
                @media print {
                    body { margin: 0; }
                    .container { border: none; }
                }
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <h1><i class="fas fa-hotel"></i> منتجع صحي</h1>
                    <p>سند مصروف</p>
                </div>
                <div class="section">
                    <div class="item">
                        <div class="label">نوع المصروف</div>
                        <div class="value">${expense.type}</div>
                    </div>
                    <div class="item">
                        <div class="label">المبلغ</div>
                        <div class="value amount">${expense.amount} د.إ</div>
                    </div>
                    <div class="item">
                        <div class="label">التاريخ</div>
                        <div class="value">${new Date(expense.date).toLocaleDateString('ar-AE')}</div>
                    </div>
                    ${expense.notes ? `<div class="item">
                        <div class="label">ملاحظات</div>
                        <div class="value">${expense.notes}</div>
                    </div>` : ''}
                    ${expense.customCheckbox && expense.customText ? `<div class="item">
                        <div class="label">نص إضافي</div>
                        <div class="value">${expense.customText}</div>
                    </div>` : ''}
                </div>
                <div class="footer">
                    <p>توقيع: ________________</p>
                </div>
            </div>
        </body>
        </html>
    `;
}

function generateBookingPrintHTML(booking) {
    return `
        <!DOCTYPE html>
        <html dir="rtl" lang="ar">
        <head>
            <meta charset="UTF-8">
            <title>سند حجز</title>
            <style>
                @import url('https://fonts.googleapis.com/css2?family=Noto+Sans+Arabic:wght@300;400;500;600;700&display=swap');
                body {
                    font-family: 'Noto Sans Arabic', Arial, sans-serif;
                    padding: 20px;
                    direction: rtl;
                    text-rendering: optimizeLegibility;
                    -webkit-font-smoothing: antialiased;
                    margin: 0;
                }
                .container { max-width: 600px; margin: auto; border: 2px solid #d4af37; padding: 20px; }
                .header { text-align: center; border-bottom: 2px solid #d4af37; padding-bottom: 20px; margin-bottom: 20px; }
                .header h1 { color: #d4af37; margin: 0; font-weight: 700; }
                .section { margin: 20px 0; }
                .row { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin: 15px 0; }
                .item { border-bottom: 1px solid #e0e0e0; padding-bottom: 10px; }
                .label { color: #999; font-size: 12px; margin-bottom: 5px; font-weight: 500; }
                .value { font-weight: bold; color: #333; }
                .status { padding: 8px 12px; border-radius: 4px; display: inline-block; }
                .status-confirmed { background: #c8e6c9; color: #2e7d32; }
                .status-pending { background: #fff9c4; color: #f57f17; }
                .footer { text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid #e0e0e0; color: #999; font-size: 12px; }
                @media print {
                    body { margin: 0; }
                    .container { border: none; }
                }
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <h1><i class="fas fa-hotel"></i> منتجع صحي</h1>
                    <p>سند حجز</p>
                </div>
                <div class="section">
                    <div class="row">
                        <div class="item">
                            <div class="label">اسم العميل</div>
                            <div class="value">${booking.customerName}</div>
                        </div>
                        <div class="item">
                            <div class="label">رقم الهاتف</div>
                            <div class="value">${booking.phone}</div>
                        </div>
                    </div>
                    <div class="row">
                        <div class="item">
                            <div class="label">نوع الخدمة</div>
                            <div class="value">${booking.serviceType}</div>
                        </div>
                        <div class="item">
                            <div class="label">الموظف المنفذ</div>
                            <div class="value">${booking.employee}</div>
                        </div>
                    </div>
                    <div class="item">
                        <div class="label">التاريخ والوقت</div>
                        <div class="value">${new Date(booking.dateTime).toLocaleString('ar-AE')}</div>
                    </div>
                    <div class="item">
                        <div class="label">الحالة</div>
                        <div class="status ${booking.status === 'مؤكد' ? 'status-confirmed' : 'status-pending'}">${booking.status}</div>
                    </div>
                    ${booking.notes ? `<div class="item">
                        <div class="label">ملاحظات</div>
                        <div class="value">${booking.notes}</div>
                    </div>` : ''}
                    ${booking.customCheckbox && booking.customText ? `<div class="item">
                        <div class="label">نص إضافي</div>
                        <div class="value">${booking.customText}</div>
                    </div>` : ''}
                </div>
                <div class="footer">
                    <p>شكراً على تعاملكم معنا</p>
                </div>
            </div>
        </body>
        </html>
    `;
}

process.on('uncaughtException', (error) => {
    console.error('Uncaught Exception:', error);
});

process.on('unhandledRejection', (reason, promise) => {
    console.error('Unhandled Rejection:', reason);
});