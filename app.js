// ============= DATA MANAGEMENT =============

class SpaApp {
    constructor() {
        this.currentUser = null;
        this.currentPage = 'dashboard';
        this.autoSaveInterval = null;
        this.currentEditServiceId = null;
        this.currentEditExpenseId = null;
        this.currentEditInvoiceId = null;
        this.currentEditBookingId = null;
        this.initializeData();
        this.setupEventListeners();
        this.setupAutoUpdates();
        this.setupAutoSave();
        this.setupSearch();
        this.registerServiceWorker();
        this.updateDate();
        setInterval(() => this.updateDate(), 60000);
    }

    registerServiceWorker() {
        if ('serviceWorker' in navigator) {
            navigator.serviceWorker.register('sw.js').catch(err => {
                console.log('ServiceWorker registration failed: ', err);
            });
        }
        
        window.addEventListener('online', () => this.showOnlineStatus());
        window.addEventListener('offline', () => this.showOfflineStatus());
        
        window.addEventListener('beforeunload', () => {
            try {
                const data = this.getData();
                this.saveData(data);
                console.log('✓ تم حفظ البيانات قبل إغلاق الصفحة');
            } catch (e) {
                console.error('خطأ في الحفظ الأخير:', e);
            }
        });
        
        window.addEventListener('visibilitychange', () => {
            if (document.hidden) {
                try {
                    const data = this.getData();
                    this.saveData(data);
                    console.log('✓ تم حفظ البيانات عند إخفاء الصفحة');
                } catch (e) {
                    console.error('خطأ في الحفظ عند إخفاء الصفحة:', e);
                }
            }
        });
        
        if (!navigator.onLine) {
            this.showOfflineStatus();
        }
    }

    showOfflineStatus() {
        const indicator = document.querySelector('.offline-indicator');
        if (indicator) {
            indicator.textContent = '📶 وضع بدون اتصال - البيانات محفوظة محليًا';
            indicator.classList.add('show');
            indicator.classList.remove('online');
        }
    }

    showOnlineStatus() {
        const indicator = document.querySelector('.offline-indicator');
        if (indicator) {
            indicator.textContent = '✓ متصل بالإنترنت';
            indicator.classList.add('show', 'online');
            setTimeout(() => {
                indicator.classList.remove('show');
            }, 3000);
        }
    }

    setupAutoSave() {
        const forms = ['serviceForm', 'expenseForm', 'invoiceForm', 'bookingForm'];
        forms.forEach(formId => {
            const form = document.getElementById(formId);
            if (form) {
                form.addEventListener('input', () => this.autoSaveFormData(formId));
                form.addEventListener('change', () => this.autoSaveFormData(formId));
            }
        });
        
        this.autoSaveInterval = setInterval(() => {
            const data = this.getData();
            this.saveData(data);
        }, 5000);
    }

    autoSaveFormData(formId) {
        const form = document.getElementById(formId);
        if (!form) return;
        
        const formData = new FormData(form);
        const data = {};
        formData.forEach((value, key) => {
            data[key] = value;
        });
        
        localStorage.setItem(`formDraft_${formId}`, JSON.stringify(data));
    }

    restoreFormData(formId) {
        const savedData = localStorage.getItem(`formDraft_${formId}`);
        if (!savedData) return;
        
        try {
            const data = JSON.parse(savedData);
            const form = document.getElementById(formId);
            if (form) {
                Object.keys(data).forEach(key => {
                    const field = form.elements[key];
                    if (field) {
                        if (field.type === 'checkbox') {
                            field.checked = data[key] === 'on';
                        } else {
                            field.value = data[key];
                        }
                    }
                });
            }
        } catch (e) {
            console.error('خطأ في استعادة البيانات المحفوظة', e);
        }
    }

    clearFormDraft(formId) {
        localStorage.removeItem(`formDraft_${formId}`);
    }

    setupSearch() {
        const searchInputs = document.querySelectorAll('[data-search]');
        searchInputs.forEach(input => {
            let searchTimeout;
            input.addEventListener('input', (e) => {
                clearTimeout(searchTimeout);
                const target = e.target.dataset.search;
                const query = e.target.value.toLowerCase().trim();
                
                searchTimeout = setTimeout(() => {
                    this.performSearch(target, query);
                }, 150);
            });
        });
    }

    performSearch(tableId, query) {
        const tbody = document.getElementById(tableId);
        if (!tbody) return;

        const rows = tbody.querySelectorAll('tr');
        let visibleCount = 0;

        if (query === '') {
            rows.forEach(row => {
                row.style.display = '';
                visibleCount++;
            });
        } else {
            rows.forEach(row => {
                const cells = row.querySelectorAll('td');
                let found = false;
                
                for (let cell of cells) {
                    if (cell.textContent.toLowerCase().includes(query)) {
                        found = true;
                        break;
                    }
                }
                
                if (found) {
                    row.style.display = '';
                    visibleCount++;
                } else {
                    row.style.display = 'none';
                }
            });
        }

        const emptyId = `no${tableId.replace('TableBody', '').charAt(0).toUpperCase() + tableId.replace('TableBody', '').slice(1)}`;
        const emptyMessage = document.getElementById(emptyId);
        if (emptyMessage) {
            emptyMessage.style.display = visibleCount === 0 ? 'block' : 'none';
        }
    }

    setupAutoUpdates() {
        window.addEventListener('dataUpdated', () => {
            if (this.currentPage === 'dashboard') {
                this.updateDashboard();
                this.loadRecentServices();
            } else if (this.currentPage === 'reports') {
                this.applyReportFilters();
            }
        });
        
        setInterval(() => {
            this.verifyDataIntegrity();
        }, 10000);
    }
    
    verifyDataIntegrity() {
        try {
            const stored = localStorage.getItem('spaData');
            if (!stored) {
                console.error('⚠️ تحذير حرج: لا توجد بيانات في localStorage!');
                const defaultData = this.getDefaultData();
                localStorage.setItem('spaData', JSON.stringify(defaultData));
                return false;
            }
            
            const data = JSON.parse(stored);
            if (!data.services || !data.expenses || !data.invoices || !data.bookings) {
                console.error('⚠️ تحذير: البيانات تفتد المصفوفات الأساسية');
                return false;
            }
            
            return true;
        } catch (e) {
            console.error('خطأ في التحقق من سلامة البيانات:', e);
            return false;
        }
    }

    triggerDataUpdate() {
        window.dispatchEvent(new Event('dataUpdated'));
    }

    initializeData() {
        try {
            const stored = localStorage.getItem('spaData');
            
            if (!stored) {
                const defaultData = this.getDefaultData();
                const jsonStr = JSON.stringify(defaultData);
                localStorage.setItem('spaData', jsonStr);
                
                const verify = localStorage.getItem('spaData');
                if (!verify) {
                    throw new Error('فشل في حفظ البيانات الافتراضية');
                }
            } else {
                try {
                    const parsed = JSON.parse(stored);
                    if (!parsed || typeof parsed !== 'object') {
                        const defaultData = this.getDefaultData();
                        localStorage.setItem('spaData', JSON.stringify(defaultData));
                    }
                } catch (e) {
                    console.warn('تحذير: البيانات المحفوظة تالفة، إعادة تعيين');
                    const defaultData = this.getDefaultData();
                    localStorage.setItem('spaData', JSON.stringify(defaultData));
                }
            }
        } catch (e) {
            console.error('خطأ حرج في تهيئة البيانات:', e);
            alert('خطأ في تهيئة التطبيق. تأكد من تفعيل التخزين المحلي');
        }
    }

    getData() {
        try {
            const stored = localStorage.getItem('spaData');
            
            if (!stored) {
                console.warn('لا توجد بيانات مخزنة، تم استخدام البيانات الافتراضية');
                const defaultData = this.getDefaultData();
                const jsonStr = JSON.stringify(defaultData);
                localStorage.setItem('spaData', jsonStr);
                return JSON.parse(JSON.stringify(defaultData));
            }
            
            let data;
            try {
                data = JSON.parse(stored);
            } catch (parseError) {
                console.error('خطأ في تحليل JSON:', parseError);
                console.error('البيانات المحفوظة:', stored.substring(0, 100));
                throw new Error('البيانات المحفوظة تالفة وغير قابلة للقراءة');
            }
            
            if (typeof data !== 'object' || data === null) {
                console.warn('البيانات لا تحتوي على الصيغة الصحيحة');
                const defaultData = this.getDefaultData();
                localStorage.setItem('spaData', JSON.stringify(defaultData));
                return JSON.parse(JSON.stringify(defaultData));
            }
            
            if (!Array.isArray(data.services)) {
                console.warn('تم إصلاح: services ليست مصفوفة');
                data.services = [];
            }
            if (!Array.isArray(data.expenses)) {
                console.warn('تم إصلاح: expenses ليست مصفوفة');
                data.expenses = [];
            }
            if (!Array.isArray(data.invoices)) {
                console.warn('تم إصلاح: invoices ليست مصفوفة');
                data.invoices = [];
            }
            if (!Array.isArray(data.bookings)) {
                console.warn('تم إصلاح: bookings ليست مصفوفة');
                data.bookings = [];
            }
            if (!Array.isArray(data.serviceTypes)) {
                console.warn('تم إصلاح: serviceTypes ليست مصفوفة');
                data.serviceTypes = this.getDefaultData().serviceTypes;
            }
            if (!Array.isArray(data.paymentMethods)) {
                console.warn('تم إصلاح: paymentMethods ليست مصفوفة');
                data.paymentMethods = this.getDefaultData().paymentMethods;
            }
            
            data.services.forEach((s, idx) => {
                if (!s.id) {
                    s.id = Date.now() + Math.random() + idx;
                    console.warn(`تم إضافة ID مفقود للخدمة ${idx}`);
                }
            });
            data.expenses.forEach((e, idx) => {
                if (!e.id) {
                    e.id = Date.now() + Math.random() + idx;
                    console.warn(`تم إضافة ID مفقود للمصروف ${idx}`);
                }
            });
            data.invoices.forEach((i, idx) => {
                if (!i.id) {
                    i.id = Date.now() + Math.random() + idx;
                    console.warn(`تم إضافة ID مفقود للفاتورة ${idx}`);
                }
            });
            data.bookings.forEach((b, idx) => {
                if (!b.id) {
                    b.id = Date.now() + Math.random() + idx;
                    console.warn(`تم إضافة ID مفقود للحجز ${idx}`);
                }
            });
            
            data.services.forEach(s => {
                if (s.date && typeof s.date === 'number') {
                    s.date = new Date(s.date).toISOString();
                    console.log('تم تحويل تاريخ الخدمة من timestamp إلى ISO');
                }
            });
            
            const dataCopy = JSON.parse(JSON.stringify(data));
            return dataCopy;
        } catch (e) {
            console.error('خطأ حرج في قراءة البيانات:', e);
            const defaultData = this.getDefaultData();
            try {
                localStorage.setItem('spaData', JSON.stringify(defaultData));
                console.log('تم استرجاع البيانات الافتراضية بعد خطأ');
            } catch (saveError) {
                console.error('فشل في حفظ البيانات الافتراضية:', saveError);
            }
            return JSON.parse(JSON.stringify(defaultData));
        }
    }

    getDefaultData() {
        return {
            services: [],
            expenses: [],
            invoices: [],
            bookings: [],
            serviceTypes: [
                { name: 'حمام مغربي', price: 150 },
                { name: 'مساج', price: 200 },
                { name: 'تنظيف بشرة', price: 120 },
                { name: 'علاج حجامة', price: 100 },
                { name: 'حمام بخار', price: 80 }
            ],
            paymentMethods: ['نقدًا', 'بطاقة', 'تحويل بنكي', 'محفظة'],
            spaName: 'منتجع صحي'
        };
    }

    saveData(data) {
        try {
            if (!data) {
                data = this.getDefaultData();
            }
            
            if (!Array.isArray(data.services)) data.services = [];
            if (!Array.isArray(data.expenses)) data.expenses = [];
            if (!Array.isArray(data.invoices)) data.invoices = [];
            if (!Array.isArray(data.bookings)) data.bookings = [];
            if (!Array.isArray(data.serviceTypes)) data.serviceTypes = [];
            if (!Array.isArray(data.paymentMethods)) data.paymentMethods = [];
            
            const dataCopy = JSON.parse(JSON.stringify(data));
            const jsonString = JSON.stringify(dataCopy);
            
            localStorage.setItem('spaData', jsonString);
            
            const verification = localStorage.getItem('spaData');
            if (!verification) {
                throw new Error('فشل التحقق من حفظ البيانات - لم يتم إرجاع البيانات');
            }
            
            try {
                const verifiedData = JSON.parse(verification);
                
                if (!Array.isArray(verifiedData.services) || !Array.isArray(verifiedData.expenses) || 
                    !Array.isArray(verifiedData.invoices) || !Array.isArray(verifiedData.bookings)) {
                    throw new Error('البيانات المحفوظة لا تحتوي على البنية الصحيحة');
                }
                
                if (verifiedData.services.length !== data.services.length) {
                    console.warn('تحذير: عدد الخدمات المحفوظة != المتوقع', {
                        محفوظ: verifiedData.services.length,
                        متوقع: data.services.length
                    });
                }
            } catch (parseError) {
                console.error('خطأ في التحقق من البيانات المحفوظة:', parseError);
                throw new Error('فشل التحقق من سلامة البيانات المحفوظة');
            }
        } catch (e) {
            console.error('خطأ حرج في حفظ البيانات:', e);
            try {
                const currentData = localStorage.getItem('spaData');
                if (!currentData) {
                    const defaultData = this.getDefaultData();
                    localStorage.setItem('spaData', JSON.stringify(defaultData));
                    console.log('تم استرجاع البيانات الافتراضية');
                }
            } catch (fallbackError) {
                console.error('فشل النسخة الاحتياطية من الحفظ:', fallbackError);
            }
        }
    }

    setupEventListeners() {
        // Sidebar toggle
        const sidebarToggle = document.getElementById('sidebarToggle');
        if (sidebarToggle) {
            sidebarToggle.addEventListener('click', () => this.toggleSidebar());
        }

        // Navigation
        document.querySelectorAll('.nav-item').forEach(btn => {
            btn.addEventListener('click', (e) => this.navigateToPage(e));
        });

        window.addEventListener('dataUpdated', () => {
            if (this.currentPage === 'reports') {
                try {
                    this.applyReportFilters();
                    console.log('✓ تم تحديث بيانات التقارير تلقائياً');
                } catch (e) {
                    console.error('خطأ في تحديث التقارير:', e);
                }
            }
        });

        // Services
        const addServiceBtn = document.getElementById('addServiceBtn');
        if (addServiceBtn) {
            addServiceBtn.addEventListener('click', () => this.toggleServiceForm(true));
        }

        const cancelServiceBtn = document.getElementById('cancelServiceBtn');
        if (cancelServiceBtn) {
            cancelServiceBtn.addEventListener('click', () => this.toggleServiceForm(false));
        }

        const serviceForm = document.getElementById('serviceForm');
        if (serviceForm) {
            serviceForm.addEventListener('submit', (e) => this.handleAddService(e));
        }

        this.setupServiceTypeAutocomplete();

        // Expenses
        const addExpenseBtn = document.getElementById('addExpenseBtn');
        if (addExpenseBtn) {
            addExpenseBtn.addEventListener('click', () => this.toggleExpenseForm(true));
        }

        const cancelExpenseBtn = document.getElementById('cancelExpenseBtn');
        if (cancelExpenseBtn) {
            cancelExpenseBtn.addEventListener('click', () => this.toggleExpenseForm(false));
        }

        const expenseForm = document.getElementById('expenseForm');
        if (expenseForm) {
            expenseForm.addEventListener('submit', (e) => this.handleAddExpense(e));
        }

        const expenseCustomCheckbox = document.getElementById('expenseCustomCheckbox');
        if (expenseCustomCheckbox) {
            expenseCustomCheckbox.addEventListener('change', (e) => {
                const customText = document.getElementById('expenseCustomText');
                if (customText) {
                    customText.style.display = e.target.checked ? 'block' : 'none';
                }
            });
        }

        // Invoices
        const addInvoiceBtn = document.getElementById('addInvoiceBtn');
        if (addInvoiceBtn) {
            addInvoiceBtn.addEventListener('click', () => this.toggleInvoiceForm(true));
        }

        const cancelInvoiceBtn = document.getElementById('cancelInvoiceBtn');
        if (cancelInvoiceBtn) {
            cancelInvoiceBtn.addEventListener('click', () => this.toggleInvoiceForm(false));
        }

        const invoiceForm = document.getElementById('invoiceForm');
        if (invoiceForm) {
            invoiceForm.addEventListener('submit', (e) => this.handleAddInvoice(e));
        }

        const invoiceCustomCheckbox = document.getElementById('invoiceCustomCheckbox');
        if (invoiceCustomCheckbox) {
            invoiceCustomCheckbox.addEventListener('change', (e) => {
                const customText = document.getElementById('invoiceCustomText');
                if (customText) {
                    customText.style.display = e.target.checked ? 'block' : 'none';
                }
            });
        }

        // Bookings
        const addBookingBtn = document.getElementById('addBookingBtn');
        if (addBookingBtn) {
            addBookingBtn.addEventListener('click', () => this.toggleBookingForm(true));
        }

        const cancelBookingBtn = document.getElementById('cancelBookingBtn');
        if (cancelBookingBtn) {
            cancelBookingBtn.addEventListener('click', () => this.toggleBookingForm(false));
        }

        const bookingForm = document.getElementById('bookingForm');
        if (bookingForm) {
            bookingForm.addEventListener('submit', (e) => this.handleAddBooking(e));
        }

        const bookingCustomCheckbox = document.getElementById('bookingCustomCheckbox');
        if (bookingCustomCheckbox) {
            bookingCustomCheckbox.addEventListener('change', (e) => {
                const customText = document.getElementById('bookingCustomText');
                if (customText) {
                    customText.style.display = e.target.checked ? 'block' : 'none';
                }
            });
        }

        // Reports
        const generateReportBtn = document.getElementById('generateReportBtn');
        if (generateReportBtn) {
            generateReportBtn.addEventListener('click', () => this.generateReport());
        }

        const printReportBtn = document.getElementById('printReportBtn');
        if (printReportBtn) {
            printReportBtn.addEventListener('click', () => window.print());
        }

        const exportPdfBtn = document.getElementById('exportPdfBtn');
        if (exportPdfBtn) {
            exportPdfBtn.addEventListener('click', () => this.exportPDF());
        }

        // Settings tabs
        document.querySelectorAll('.tab-button').forEach(btn => {
            btn.addEventListener('click', (e) => this.switchTab(e));
        });

        // Settings - Service Types
        const addServiceTypeBtn = document.getElementById('addServiceTypeBtn');
        if (addServiceTypeBtn) {
            addServiceTypeBtn.addEventListener('click', () => this.addServiceType());
        }

        const saveSpaNameBtn = document.getElementById('saveSpaNameBtn');
        if (saveSpaNameBtn) {
            saveSpaNameBtn.addEventListener('click', () => this.saveSpaName());
        }
    }


    setupServiceTypeAutocomplete() {
        const serviceTypeInput = document.getElementById('serviceType');
        const suggestionsList = document.getElementById('serviceTypeSuggestions');
        
        if (!serviceTypeInput || !suggestionsList) return;

        const data = this.getData();
        const serviceTypes = data.serviceTypes || [];
        const defaultTypes = ['حمام مغربي', 'مساج', 'تنظيف بشرة', 'علاج حجامة', 'حمام بخار'];
        const allServiceNames = [...new Set([
            ...serviceTypes.map(s => s.name),
            ...defaultTypes
        ])];

        const showSuggestions = (value) => {
            suggestionsList.innerHTML = '';
            if (!value.trim()) {
                allServiceNames.forEach(type => {
                    const li = document.createElement('li');
                    li.textContent = type;
                    li.addEventListener('click', () => {
                        serviceTypeInput.value = type;
                        suggestionsList.style.display = 'none';
                    });
                    suggestionsList.appendChild(li);
                });
            } else {
                const filtered = allServiceNames.filter(type =>
                    type.includes(value)
                );
                if (filtered.length > 0) {
                    filtered.forEach(type => {
                        const li = document.createElement('li');
                        li.textContent = type;
                        li.addEventListener('click', () => {
                            serviceTypeInput.value = type;
                            suggestionsList.style.display = 'none';
                        });
                        suggestionsList.appendChild(li);
                    });
                } else {
                    const li = document.createElement('li');
                    li.textContent = 'لا توجد نتائج';
                    li.style.pointerEvents = 'none';
                    li.style.opacity = '0.5';
                    suggestionsList.appendChild(li);
                }
            }
            suggestionsList.style.display = suggestionsList.children.length > 0 ? 'block' : 'none';
        };

        serviceTypeInput.addEventListener('focus', () => {
            showSuggestions(serviceTypeInput.value);
        });

        serviceTypeInput.addEventListener('input', () => {
            showSuggestions(serviceTypeInput.value);
        });

        document.addEventListener('click', (e) => {
            if (!e.target.closest('.autocomplete-wrapper')) {
                suggestionsList.style.display = 'none';
            }
        });
    }

    // ============= NAVIGATION =============

    showMainApp() {
        try {
            this.navigateToPage(null, 'dashboard');
            this.updateDashboard();
            this.loadServicesList();
            this.loadPaymentMethods();
        } catch (error) {
            console.error('Error in showMainApp:', error);
            setTimeout(() => this.showMainApp(), 500);
        }
    }

    navigateToPage(e, page = null) {
        try {
            if (e) {
                e.preventDefault();
                const navItem = e.target.closest('.nav-item');
                if (navItem) {
                    page = navItem.dataset.page;
                    document.querySelectorAll('.nav-item').forEach(btn => btn.classList.remove('active'));
                    navItem.classList.add('active');
                }
            }

            this.currentPage = page;

            document.querySelectorAll('.page-content').forEach(p => p.classList.remove('active'));
            const pageEl = document.getElementById(page + 'Page');
            if (pageEl) pageEl.classList.add('active');

            const titles = {
                dashboard: 'لوحة التحكم',
                services: 'تسجيل الخدمة',
                expenses: 'المصروفات',
                invoices: 'الفواتير',
                bookings: 'الحجوزات',
                reports: 'التقارير المالية المتقدمة',
                settings: 'الإعدادات'
            };

            const titleEl = document.getElementById('pageTitle');
            if (titleEl) titleEl.textContent = titles[page];

            if (page === 'dashboard') {
                this.updateDashboard();
                this.loadRecentServices();
            } else if (page === 'services') {
                this.loadServices();
            } else if (page === 'expenses') {
                this.loadExpenses();
            } else if (page === 'invoices') {
                this.loadInvoices();
            } else if (page === 'bookings') {
                this.loadBookings();
            } else if (page === 'reports') {
                this.initializeAdvancedReports();
            }
        } catch (error) {
            console.error('Error in navigateToPage:', error);
        }
    }

    // ============= DASHBOARD =============

    updateDashboard() {
        try {
            const data = this.getData();
            const today = new Date().toDateString();

            const todayServices = data.services.filter(s => {
                const serviceDate = new Date(s.date).toDateString();
                return serviceDate === today;
            });

            const todayExpenses = data.expenses.filter(e => {
                const expenseDate = new Date(e.date).toDateString();
                return expenseDate === today;
            });

            const todayRevenue = todayServices.reduce((sum, s) => sum + parseFloat(s.amount), 0);
            const totalExpenses = todayExpenses.reduce((sum, e) => sum + parseFloat(e.amount), 0);

            const revenueEl = document.getElementById('todayRevenue');
            const customersEl = document.getElementById('todayCustomers');
            const bookingsEl = document.getElementById('activeBookings');
            const expensesEl = document.getElementById('totalExpenses');
            const profitEl = document.getElementById('netProfit');

            if (revenueEl) revenueEl.textContent = `${todayRevenue.toFixed(2)} د.إ`;
            if (customersEl) customersEl.textContent = new Set(todayServices.map(s => s.customerName)).size;
            if (bookingsEl) bookingsEl.textContent = data.bookings.filter(b => b.status === 'مؤكد').length;
            if (expensesEl) expensesEl.textContent = `${totalExpenses.toFixed(2)} د.إ`;
            if (profitEl) profitEl.textContent = `${(todayRevenue - totalExpenses).toFixed(2)} د.إ`;
        } catch (error) {
            console.error('Error in updateDashboard:', error);
        }
    }

    loadRecentServices() {
        try {
            const data = this.getData();
            const recentServices = data.services.slice(-5).reverse();
            const list = document.getElementById('recentServicesList');

            if (!list) {
                console.warn('recentServicesList element not found');
                return;
            }

            if (recentServices.length === 0) {
                list.innerHTML = '<p class="empty-state">لا توجد خدمات مسجلة حالياً</p>';
                return;
            }

            list.innerHTML = recentServices.map(service => `
                <div class="service-item">
                    <div class="service-item-info">
                        <div class="service-item-name">${service.customerName}</div>
                        <div class="service-item-details">${service.serviceType} - ${service.employee}</div>
                    </div>
                    <div class="service-item-amount">${service.amount} د.إ</div>
                </div>
            `).join('');
        } catch (error) {
            console.error('Error in loadRecentServices:', error);
        }
    }

    // ============= SERVICES =============

    toggleServiceForm(show) {
        const form = document.getElementById('serviceFormContainer');
        if (show) {
            form.style.display = 'block';
        } else {
            form.style.display = 'none';
            document.getElementById('serviceForm').reset();
            this.currentEditServiceId = null;
        }
    }

    handleAddService(e) {
        e.preventDefault();
        const data = this.getData();
        const now = new Date();

        const service = {
            id: this.currentEditServiceId || Date.now(),
            customerName: document.getElementById('serviceCustomerName').value,
            phone: document.getElementById('servicePhone').value,
            serviceType: document.getElementById('serviceType').value,
            employee: document.getElementById('serviceEmployee').value,
            paymentMethod: document.getElementById('servicePaymentMethod').value,
            amount: document.getElementById('serviceAmount').value,
            notes: document.getElementById('serviceNotes').value,
            date: this.currentEditServiceId ? data.services.find(s => s.id === this.currentEditServiceId)?.date : now.toISOString()
        };

        if (!Array.isArray(data.services)) data.services = [];
        
        if (this.currentEditServiceId) {
            const index = data.services.findIndex(s => s.id === this.currentEditServiceId);
            if (index !== -1) {
                data.services[index] = service;
                console.log('✓ تم تحديث الخدمة:', service.id);
            }
        } else {
            data.services.push(service);
            console.log('✓ تم إضافة خدمة جديدة:', service.id);
        }
        
        this.saveData(data);
        
        setTimeout(() => {
            const verification = this.getData();
            const serviceExists = verification.services.some(s => s.id === service.id);
            if (!serviceExists) {
                console.error('❌ خطأ حرج: لم يتم حفظ الخدمة!');
                this.saveData(data);
            } else {
                console.log('✓✓ تم التحقق من حفظ الخدمة بنجاح');
            }
        }, 100);
        
        this.clearFormDraft('serviceForm');
        this.currentEditServiceId = null;
        document.getElementById('serviceForm').reset();
        this.toggleServiceForm(false);
        this.loadServices();
        this.updateDashboard();
        this.triggerDataUpdate();
    }

    loadServices() {
        const data = this.getData();
        const tbody = document.getElementById('servicesTableBody');
        const noServices = document.getElementById('noServices');

        if (data.services.length === 0) {
            tbody.innerHTML = '';
            noServices.style.display = 'block';
            return;
        }

        noServices.style.display = 'none';
        tbody.innerHTML = [...data.services].reverse().map((service, index) => {
            let serviceDate;
            if (typeof service.date === 'number') {
                serviceDate = new Date(service.date);
            } else {
                serviceDate = new Date(service.date);
            }
            
            const day = String(serviceDate.getDate()).padStart(2, '0');
            const month = String(serviceDate.getMonth() + 1).padStart(2, '0');
            const year = serviceDate.getFullYear();
            let hours = serviceDate.getHours();
            const minutes = String(serviceDate.getMinutes()).padStart(2, '0');
            const hours12 = hours % 12 || 12;
            const ampm = hours >= 12 ? 'م' : 'ص';
            const dateTimeFormatted = `${day}/${month}/${year} ${hours12}:${minutes} ${ampm}`;
            
            return `
            <tr>
                <td>${index + 1}</td>
                <td>${service.customerName}</td>
                <td>${service.phone}</td>
                <td>${service.serviceType}</td>
                <td>${service.employee}</td>
                <td>${service.amount} د.إ</td>
                <td>${service.paymentMethod}</td>
                <td>${dateTimeFormatted}</td>
                <td>
                    <div class="table-actions">
                        <button class="btn-print" data-action="print" data-id="${service.id}"><i class="fas fa-print"></i> طباعة</button>
                        <button class="btn-edit" data-action="edit" data-id="${service.id}"><i class="fas fa-edit"></i> تعديل</button>
                        <button class="btn-delete" data-action="delete" data-id="${service.id}"><i class="fas fa-trash"></i> حذف</button>
                    </div>
                </td>
            </tr>
        `}).join('');
        
        this.attachServiceButtonListeners();
    }

    attachServiceButtonListeners() {
        const tbody = document.getElementById('servicesTableBody');
        if (!tbody) return;
        
        tbody.querySelectorAll('.table-actions button').forEach(button => {
            button.addEventListener('click', (e) => {
                e.preventDefault();
                const action = button.dataset.action;
                const id = parseInt(button.dataset.id, 10);
                
                if (action === 'print') {
                    this.printService(id);
                } else if (action === 'edit') {
                    this.editService(id);
                } else if (action === 'delete') {
                    this.deleteService(id);
                }
            });
        });
    }

    editService(id) {
        const data = this.getData();
        const service = data.services.find(s => parseInt(s.id) === parseInt(id));
        if (service) {
            this.currentEditServiceId = id;
            document.getElementById('serviceCustomerName').value = service.customerName;
            document.getElementById('servicePhone').value = service.phone;
            document.getElementById('serviceType').value = service.serviceType;
            document.getElementById('serviceEmployee').value = service.employee;
            document.getElementById('servicePaymentMethod').value = service.paymentMethod;
            document.getElementById('serviceAmount').value = service.amount;
            document.getElementById('serviceNotes').value = service.notes;
            
            document.getElementById('serviceFormContainer').style.display = 'block';
        }
    }

    deleteService(id, skipConfirm = false) {
        if (!skipConfirm && !confirm('هل تريد حذف هذه الخدمة؟')) return;
        
        const data = this.getData();
        const initialLength = data.services.length;
        data.services = data.services.filter(s => parseInt(s.id) !== parseInt(id));
        
        if (data.services.length < initialLength) {
            this.saveData(data);
            
            setTimeout(() => {
                const verification = this.getData();
                const deleted = !verification.services.some(s => parseInt(s.id) === parseInt(id));
                if (!deleted) {
                    console.error('❌ خطأ حرج: لم يتم حذف الخدمة من التخزين!');
                    this.saveData(data);
                } else {
                    console.log('✓ تم حذف الخدمة بنجاح:', id);
                }
            }, 100);
            
            this.loadServices();
            this.updateDashboard();
            this.triggerDataUpdate();
        }
    }

    // ============= EXPENSES =============

    toggleExpenseForm(show) {
        const form = document.getElementById('expenseFormContainer');
        if (show) {
            form.style.display = 'block';
        } else {
            form.style.display = 'none';
            document.getElementById('expenseForm').reset();
            this.currentEditExpenseId = null;
        }
    }

    handleAddExpense(e) {
        e.preventDefault();
        const data = this.getData();

        const expense = {
            id: this.currentEditExpenseId || Date.now(),
            type: document.getElementById('expenseType').value,
            amount: document.getElementById('expenseAmount').value,
            notes: document.getElementById('expenseNotes').value,
            customCheckbox: document.getElementById('expenseCustomCheckbox').checked,
            customText: document.getElementById('expenseCustomText').value,
            date: this.currentEditExpenseId ? data.expenses.find(e => e.id === this.currentEditExpenseId)?.date : new Date().toISOString()
        };

        if (!Array.isArray(data.expenses)) data.expenses = [];
        
        if (this.currentEditExpenseId) {
            const index = data.expenses.findIndex(e => e.id === this.currentEditExpenseId);
            if (index !== -1) {
                data.expenses[index] = expense;
                console.log('✓ تم تحديث المصروف:', expense.id);
            }
        } else {
            data.expenses.push(expense);
            console.log('✓ تم إضافة مصروف جديد:', expense.id);
        }
        
        this.saveData(data);

        setTimeout(() => {
            const verification = this.getData();
            const expenseExists = verification.expenses.some(e => e.id === expense.id);
            if (!expenseExists) {
                console.error('❌ خطأ حرج: لم يتم حفظ المصروف!');
                this.saveData(data);
            } else {
                console.log('✓✓ تم التحقق من حفظ المصروف بنجاح');
            }
        }, 100);

        this.clearFormDraft('expenseForm');
        this.currentEditExpenseId = null;
        document.getElementById('expenseForm').reset();
        this.toggleExpenseForm(false);
        this.loadExpenses();
        this.updateDashboard();
        this.triggerDataUpdate();
    }

    loadExpenses() {
        const data = this.getData();
        const tbody = document.getElementById('expensesTableBody');
        const noExpenses = document.getElementById('noExpenses');

        if (data.expenses.length === 0) {
            tbody.innerHTML = '';
            noExpenses.style.display = 'block';
            return;
        }

        noExpenses.style.display = 'none';
        tbody.innerHTML = [...data.expenses].reverse().map((expense, index) => `
            <tr>
                <td>${index + 1}</td>
                <td>${expense.type}</td>
                <td>${expense.amount} د.إ</td>
                <td>${new Date(expense.date).toLocaleDateString('ar-AE')}</td>
                <td>${expense.notes || '-'}</td>
                <td>
                    <div class="table-actions">
                        <button class="btn-print" data-action="print" data-id="${expense.id}"><i class="fas fa-print"></i> طباعة</button>
                        <button class="btn-edit" data-action="edit" data-id="${expense.id}"><i class="fas fa-edit"></i> تعديل</button>
                        <button class="btn-delete" data-action="delete" data-id="${expense.id}"><i class="fas fa-trash"></i> حذف</button>
                    </div>
                </td>
            </tr>
        `).join('');
        
        this.attachExpenseButtonListeners();
    }

    attachExpenseButtonListeners() {
        const tbody = document.getElementById('expensesTableBody');
        if (!tbody) return;
        
        tbody.querySelectorAll('.table-actions button').forEach(button => {
            button.addEventListener('click', (e) => {
                e.preventDefault();
                const action = button.dataset.action;
                const id = parseInt(button.dataset.id, 10);
                
                if (action === 'print') {
                    this.printExpense(id);
                } else if (action === 'edit') {
                    this.editExpense(id);
                } else if (action === 'delete') {
                    this.deleteExpense(id);
                }
            });
        });
    }

    editExpense(id) {
        const data = this.getData();
        const expense = data.expenses.find(e => parseInt(e.id) === parseInt(id));
        if (expense) {
            this.currentEditExpenseId = id;
            document.getElementById('expenseType').value = expense.type;
            document.getElementById('expenseAmount').value = expense.amount;
            document.getElementById('expenseNotes').value = expense.notes;
            document.getElementById('expenseCustomCheckbox').checked = expense.customCheckbox || false;
            document.getElementById('expenseCustomText').value = expense.customText || '';
            
            const customText = document.getElementById('expenseCustomText');
            if (customText) {
                customText.style.display = (expense.customCheckbox || false) ? 'block' : 'none';
            }
            
            this.toggleExpenseForm(true);
        }
    }

    deleteExpense(id, skipConfirm = false) {
        if (!skipConfirm && !confirm('هل تريد حذف هذا المصروف؟')) return;
        
        const data = this.getData();
        const initialLength = data.expenses.length;
        data.expenses = data.expenses.filter(e => parseInt(e.id) !== parseInt(id));
        
        if (data.expenses.length < initialLength) {
            this.saveData(data);
            
            setTimeout(() => {
                const verification = this.getData();
                const deleted = !verification.expenses.some(e => parseInt(e.id) === parseInt(id));
                if (!deleted) {
                    console.error('❌ خطأ حرج: لم يتم حذف المصروف من التخزين!');
                    this.saveData(data);
                } else {
                    console.log('✓ تم حذف المصروف بنجاح:', id);
                }
            }, 100);
            
            this.loadExpenses();
            this.updateDashboard();
            this.triggerDataUpdate();
        }
    }

    // ============= INVOICES =============

    toggleInvoiceForm(show) {
        const form = document.getElementById('invoiceFormContainer');
        if (show) {
            form.style.display = 'block';
        } else {
            form.style.display = 'none';
            document.getElementById('invoiceForm').reset();
            this.currentEditInvoiceId = null;
        }
    }

    handleAddInvoice(e) {
        e.preventDefault();
        const data = this.getData();
        const invoiceNumber = this.currentEditInvoiceId ? 
            data.invoices.find(i => i.id === this.currentEditInvoiceId)?.invoiceNumber : 
            data.invoices.length + 1;

        const invoice = {
            id: this.currentEditInvoiceId || Date.now(),
            invoiceNumber: invoiceNumber,
            customerName: document.getElementById('invoiceCustomerName').value,
            service: document.getElementById('invoiceService').value,
            paymentMethod: document.getElementById('invoicePaymentMethod').value,
            amount: document.getElementById('invoiceAmount').value,
            status: document.getElementById('invoiceStatus').value,
            customCheckbox: document.getElementById('invoiceCustomCheckbox').checked,
            customText: document.getElementById('invoiceCustomText').value,
            date: this.currentEditInvoiceId ? data.invoices.find(i => i.id === this.currentEditInvoiceId)?.date : new Date().toISOString()
        };

        if (!Array.isArray(data.invoices)) data.invoices = [];
        
        if (this.currentEditInvoiceId) {
            const index = data.invoices.findIndex(i => i.id === this.currentEditInvoiceId);
            if (index !== -1) {
                data.invoices[index] = invoice;
                console.log('✓ تم تحديث الفاتورة:', invoice.id);
            }
        } else {
            data.invoices.push(invoice);
            console.log('✓ تم إضافة فاتورة جديدة:', invoice.id);
        }
        
        this.saveData(data);

        setTimeout(() => {
            const verification = this.getData();
            const invoiceExists = verification.invoices.some(i => i.id === invoice.id);
            if (!invoiceExists) {
                console.error('❌ خطأ حرج: لم يتم حفظ الفاتورة!');
                this.saveData(data);
            } else {
                console.log('✓✓ تم التحقق من حفظ الفاتورة بنجاح');
            }
        }, 100);

        this.clearFormDraft('invoiceForm');
        this.currentEditInvoiceId = null;
        document.getElementById('invoiceForm').reset();
        this.toggleInvoiceForm(false);
        this.loadInvoices();
        this.updateDashboard();
        this.triggerDataUpdate();
    }

    loadInvoices() {
        const data = this.getData();
        const tbody = document.getElementById('invoicesTableBody');
        const noInvoices = document.getElementById('noInvoices');

        if (data.invoices.length === 0) {
            tbody.innerHTML = '';
            noInvoices.style.display = 'block';
            return;
        }

        noInvoices.style.display = 'none';
        tbody.innerHTML = [...data.invoices].reverse().map(invoice => {
            const statusClass = invoice.status === 'مدفوعة' ? 'status-paid' : 'status-unpaid';
            return `
                <tr>
                    <td>#${invoice.invoiceNumber}</td>
                    <td>${invoice.customerName}</td>
                    <td>${invoice.service}</td>
                    <td>${invoice.amount} د.إ</td>
                    <td>${invoice.paymentMethod}</td>
                    <td><span class="status-badge ${statusClass}">${invoice.status}</span></td>
                    <td>${new Date(invoice.date).toLocaleDateString('ar-AE')}</td>
                    <td>
                        <div class="table-actions">
                            <button class="btn-print" data-action="print" data-id="${invoice.id}"><i class="fas fa-print"></i> طباعة</button>
                            <button class="btn-edit" data-action="edit" data-id="${invoice.id}"><i class="fas fa-edit"></i> تعديل</button>
                            <button class="btn-delete" data-action="delete" data-id="${invoice.id}"><i class="fas fa-trash"></i> حذف</button>
                        </div>
                    </td>
                </tr>
            `;
        }).join('');
        
        this.attachInvoiceButtonListeners();
    }

    attachInvoiceButtonListeners() {
        const tbody = document.getElementById('invoicesTableBody');
        if (!tbody) return;
        
        tbody.querySelectorAll('.table-actions button').forEach(button => {
            button.addEventListener('click', (e) => {
                e.preventDefault();
                const action = button.dataset.action;
                const id = parseInt(button.dataset.id, 10);
                
                if (action === 'print') {
                    this.printInvoice(id);
                } else if (action === 'edit') {
                    this.editInvoice(id);
                } else if (action === 'delete') {
                    this.deleteInvoice(id);
                }
            });
        });
    }

    editInvoice(id) {
        const data = this.getData();
        const invoice = data.invoices.find(i => parseInt(i.id) === parseInt(id));
        if (invoice) {
            this.currentEditInvoiceId = id;
            document.getElementById('invoiceCustomerName').value = invoice.customerName;
            document.getElementById('invoiceService').value = invoice.service;
            document.getElementById('invoicePaymentMethod').value = invoice.paymentMethod;
            document.getElementById('invoiceAmount').value = invoice.amount;
            document.getElementById('invoiceStatus').value = invoice.status;
            document.getElementById('invoiceCustomCheckbox').checked = invoice.customCheckbox || false;
            document.getElementById('invoiceCustomText').value = invoice.customText || '';
            
            const customText = document.getElementById('invoiceCustomText');
            if (customText) {
                customText.style.display = (invoice.customCheckbox || false) ? 'block' : 'none';
            }
            
            this.toggleInvoiceForm(true);
        }
    }

    deleteInvoice(id, skipConfirm = false) {
        if (!skipConfirm && !confirm('هل تريد حذف هذه الفاتورة؟')) return;
        
        const data = this.getData();
        const initialLength = data.invoices.length;
        data.invoices = data.invoices.filter(i => parseInt(i.id) !== parseInt(id));
        
        if (data.invoices.length < initialLength) {
            this.saveData(data);
            
            setTimeout(() => {
                const verification = this.getData();
                const deleted = !verification.invoices.some(i => parseInt(i.id) === parseInt(id));
                if (!deleted) {
                    console.error('❌ خطأ حرج: لم يتم حذف الفاتورة من التخزين!');
                    this.saveData(data);
                } else {
                    console.log('✓ تم حذف الفاتورة بنجاح:', id);
                }
            }, 100);
            
            this.loadInvoices();
            this.updateDashboard();
            this.triggerDataUpdate();
        }
    }

    printInvoice(id) {
        const data = this.getData();
        const invoice = data.invoices.find(i => parseInt(i.id) === parseInt(id));
        if (invoice) {
            // استخدام Electron للطباعة إذا كان متاحاً
            if (window.electronAPI && window.electronAPI.print) {
                window.electronAPI.print({
                    type: 'invoice',
                    data: invoice
                });
                return;
            }

            // الطباعة التقليدية كبديل
            const printWindow = window.open('', '', 'height=600,width=800');
            const invoiceHTML = `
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
            printWindow.document.write(invoiceHTML);
            printWindow.document.close();
            setTimeout(() => printWindow.print(), 250);
        }
    }

    printService(id) {
        const data = this.getData();
        const service = data.services.find(s => parseInt(s.id) === parseInt(id));
        if (service) {
            // استخدام Electron للطباعة إذا كان متاحاً
            if (window.electronAPI && window.electronAPI.print) {
                window.electronAPI.print({
                    type: 'service',
                    data: service
                });
                return;
            }

            // الطباعة التقليدية كبديل
            const printWindow = window.open('', '', 'height=600,width=800');
            const serviceHTML = `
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
            printWindow.document.write(serviceHTML);
            printWindow.document.close();
            setTimeout(() => printWindow.print(), 250);
        }
    }

    printExpense(id) {
        const data = this.getData();
        const expense = data.expenses.find(e => parseInt(e.id) === parseInt(id));
        if (expense) {
            // استخدام Electron للطباعة إذا كان متاحاً
            if (window.electronAPI && window.electronAPI.print) {
                window.electronAPI.print({
                    type: 'expense',
                    data: expense
                });
                return;
            }

            // الطباعة التقليدية كبديل
            const printWindow = window.open('', '', 'height=600,width=800');
            const expenseHTML = `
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
            printWindow.document.write(expenseHTML);
            printWindow.document.close();
            setTimeout(() => printWindow.print(), 250);
        }
    }

    // ============= BOOKINGS =============

    toggleBookingForm(show) {
        const form = document.getElementById('bookingFormContainer');
        if (show) {
            form.style.display = 'block';
        } else {
            form.style.display = 'none';
            document.getElementById('bookingForm').reset();
            this.currentEditBookingId = null;
        }
    }

    handleAddBooking(e) {
        e.preventDefault();
        const data = this.getData();

        const booking = {
            id: this.currentEditBookingId || Date.now(),
            customerName: document.getElementById('bookingCustomerName').value,
            phone: document.getElementById('bookingPhone').value,
            serviceType: document.getElementById('bookingServiceType').value,
            dateTime: document.getElementById('bookingDateTime').value,
            employee: document.getElementById('bookingEmployee').value,
            status: document.getElementById('bookingStatus').value,
            notes: document.getElementById('bookingNotes').value,
            customCheckbox: document.getElementById('bookingCustomCheckbox').checked,
            customText: document.getElementById('bookingCustomText').value
        };

        if (!Array.isArray(data.bookings)) data.bookings = [];
        
        if (this.currentEditBookingId) {
            const index = data.bookings.findIndex(b => b.id === this.currentEditBookingId);
            if (index !== -1) {
                data.bookings[index] = booking;
                console.log('✓ تم تحديث الحجز:', booking.id);
            }
        } else {
            data.bookings.push(booking);
            console.log('✓ تم إضافة حجز جديد:', booking.id);
        }
        
        this.saveData(data);

        setTimeout(() => {
            const verification = this.getData();
            const bookingExists = verification.bookings.some(b => b.id === booking.id);
            if (!bookingExists) {
                console.error('❌ خطأ حرج: لم يتم حفظ الحجز!');
                this.saveData(data);
            } else {
                console.log('✓✓ تم التحقق من حفظ الحجز بنجاح');
            }
        }, 100);

        this.clearFormDraft('bookingForm');
        this.currentEditBookingId = null;
        document.getElementById('bookingForm').reset();
        this.toggleBookingForm(false);
        this.loadBookings();
        this.updateDashboard();
        this.triggerDataUpdate();
    }

    loadBookings() {
        const data = this.getData();
        const tbody = document.getElementById('bookingsTableBody');
        const noBookings = document.getElementById('noBookings');

        if (data.bookings.length === 0) {
            tbody.innerHTML = '';
            noBookings.style.display = 'block';
            return;
        }

        noBookings.style.display = 'none';
        tbody.innerHTML = [...data.bookings].reverse().map((booking, index) => {
            const statusClass = booking.status === 'مؤكد' ? 'status-confirmed' : 'status-pending';
            return `
                <tr>
                    <td>${index + 1}</td>
                    <td>${booking.customerName}</td>
                    <td>${booking.phone}</td>
                    <td>${booking.serviceType}</td>
                    <td>${new Date(booking.dateTime).toLocaleString('ar-AE')}</td>
                    <td>${booking.employee}</td>
                    <td><span class="status-badge ${statusClass}">${booking.status}</span></td>
                    <td>
                        <div class="table-actions">
                            <button class="btn-print" data-action="print" data-id="${booking.id}"><i class="fas fa-print"></i> طباعة</button>
                            <button class="btn-edit" data-action="edit" data-id="${booking.id}"><i class="fas fa-edit"></i> تعديل</button>
                            <button class="btn-delete" data-action="delete" data-id="${booking.id}"><i class="fas fa-trash"></i> حذف</button>
                        </div>
                    </td>
                </tr>
            `;
        }).join('');
        
        this.attachBookingButtonListeners();
    }

    attachBookingButtonListeners() {
        const tbody = document.getElementById('bookingsTableBody');
        if (!tbody) return;
        
        tbody.querySelectorAll('.table-actions button').forEach(button => {
            button.addEventListener('click', (e) => {
                e.preventDefault();
                const action = button.dataset.action;
                const id = parseInt(button.dataset.id, 10);
                
                if (action === 'print') {
                    this.printBooking(id);
                } else if (action === 'edit') {
                    this.editBooking(id);
                } else if (action === 'delete') {
                    this.deleteBooking(id);
                }
            });
        });
    }

    editBooking(id) {
        const data = this.getData();
        const booking = data.bookings.find(b => parseInt(b.id) === parseInt(id));
        if (booking) {
            this.currentEditBookingId = id;
            document.getElementById('bookingCustomerName').value = booking.customerName;
            document.getElementById('bookingPhone').value = booking.phone;
            document.getElementById('bookingServiceType').value = booking.serviceType;
            document.getElementById('bookingDateTime').value = booking.dateTime;
            document.getElementById('bookingEmployee').value = booking.employee;
            document.getElementById('bookingStatus').value = booking.status;
            document.getElementById('bookingNotes').value = booking.notes;
            document.getElementById('bookingCustomCheckbox').checked = booking.customCheckbox || false;
            document.getElementById('bookingCustomText').value = booking.customText || '';
            
            const customText = document.getElementById('bookingCustomText');
            if (customText) {
                customText.style.display = (booking.customCheckbox || false) ? 'block' : 'none';
            }
            
            this.toggleBookingForm(true);
        }
    }

    deleteBooking(id, skipConfirm = false) {
        if (!skipConfirm && !confirm('هل تريد حذف هذا الحجز؟')) return;
        
        const data = this.getData();
        const initialLength = data.bookings.length;
        data.bookings = data.bookings.filter(b => parseInt(b.id) !== parseInt(id));
        
        if (data.bookings.length < initialLength) {
            this.saveData(data);
            
            setTimeout(() => {
                const verification = this.getData();
                const deleted = !verification.bookings.some(b => parseInt(b.id) === parseInt(id));
                if (!deleted) {
                    console.error('❌ خطأ حرج: لم يتم حذف الحجز من التخزين!');
                    this.saveData(data);
                } else {
                    console.log('✓ تم حذف الحجز بنجاح:', id);
                }
            }, 100);
            
            this.loadBookings();
            this.updateDashboard();
            this.triggerDataUpdate();
        }
    }

    printBooking(id) {
        const data = this.getData();
        const booking = data.bookings.find(b => parseInt(b.id) === parseInt(id));
        if (booking) {
            // استخدام Electron للطباعة إذا كان متاحاً
            if (window.electronAPI && window.electronAPI.print) {
                window.electronAPI.print({
                    type: 'booking',
                    data: booking
                });
                return;
            }

            // الطباعة التقليدية كبديل
            const printWindow = window.open('', '', 'height=600,width=800');
            const bookingHTML = `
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
            printWindow.document.write(bookingHTML);
            printWindow.document.close();
            setTimeout(() => printWindow.print(), 250);
        }
    }

    // ============= REPORTS =============

    generateReport() {
        const reportType = document.getElementById('reportType').value;
        const data = this.getData();
        const today = new Date();
        const currentYear = today.getFullYear();
        const currentMonth = today.getMonth();

        let filteredServices = data.services;
        let filteredExpenses = data.expenses;
        let reportTitle = '';

        if (reportType === 'daily') {
            const todayString = today.toDateString();
            filteredServices = filteredServices.filter(s => new Date(s.date).toDateString() === todayString);
            filteredExpenses = filteredExpenses.filter(e => new Date(e.date).toDateString() === todayString);
            reportTitle = `تقرير يومي - ${today.toLocaleDateString('ar-AE')}`;
        } else if (reportType === 'monthly') {
            filteredServices = filteredServices.filter(s => {
                const d = new Date(s.date);
                return d.getFullYear() === currentYear && d.getMonth() === currentMonth;
            });
            filteredExpenses = filteredExpenses.filter(e => {
                const d = new Date(e.date);
                return d.getFullYear() === currentYear && d.getMonth() === currentMonth;
            });
            const monthName = today.toLocaleDateString('ar-AE', { month: 'long', year: 'numeric' });
            reportTitle = `تقرير شهري - ${monthName}`;
        }

        const totalRevenue = filteredServices.reduce((sum, s) => sum + parseFloat(s.amount), 0);
        const totalExpenses = filteredExpenses.reduce((sum, e) => sum + parseFloat(e.amount), 0);
        const netProfit = totalRevenue - totalExpenses;

        const reportContent = document.getElementById('reportContent');
        reportContent.innerHTML = `
            <div class="report-header">
                <h3>${reportTitle}</h3>
                <p>تم الإنشاء بتاريخ: ${new Date().toLocaleString('ar-AE')}</p>
            </div>

            <div class="report-section">
                <h4>📊 ملخص الإيرادات والمصروفات</h4>
                <div class="report-stats">
                    <div class="report-stat">
                        <div class="report-stat-label">إجمالي الإيرادات</div>
                        <div class="report-stat-value">${totalRevenue.toFixed(2)} د.إ</div>
                    </div>
                    <div class="report-stat">
                        <div class="report-stat-label">إجمالي المصروفات</div>
                        <div class="report-stat-value">${totalExpenses.toFixed(2)} د.إ</div>
                    </div>
                    <div class="report-stat">
                        <div class="report-stat-label">صافي الربح</div>
                        <div class="report-stat-value">${netProfit.toFixed(2)} د.إ</div>
                    </div>
                    <div class="report-stat">
                        <div class="report-stat-label">عدد الخدمات</div>
                        <div class="report-stat-value">${filteredServices.length}</div>
                    </div>
                </div>
            </div>

            ${filteredServices.length > 0 ? `
                <div class="report-section">
                    <h4>💆‍♀️ الخدمات المسجلة</h4>
                    <table style="width: 100%; border-collapse: collapse;">
                        <thead>
                            <tr style="background: #d4af37; color: white;">
                                <th style="padding: 10px; text-align: right;">اسم العميل</th>
                                <th style="padding: 10px; text-align: right;">نوع الخدمة</th>
                                <th style="padding: 10px; text-align: right;">المبلغ</th>
                                <th style="padding: 10px; text-align: right;">الموظف</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${filteredServices.map(s => `
                                <tr style="border-bottom: 1px solid #e0e0e0;">
                                    <td style="padding: 10px;">${s.customerName}</td>
                                    <td style="padding: 10px;">${s.serviceType}</td>
                                    <td style="padding: 10px;">${s.amount} د.إ</td>
                                    <td style="padding: 10px;">${s.employee}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            ` : ''}

            ${filteredExpenses.length > 0 ? `
                <div class="report-section">
                    <h4>💵 المصروفات المسجلة</h4>
                    <table style="width: 100%; border-collapse: collapse;">
                        <thead>
                            <tr style="background: #d4af37; color: white;">
                                <th style="padding: 10px; text-align: right;">نوع المصروف</th>
                                <th style="padding: 10px; text-align: right;">المبلغ</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${filteredExpenses.map(e => `
                                <tr style="border-bottom: 1px solid #e0e0e0;">
                                    <td style="padding: 10px;">${e.type}</td>
                                    <td style="padding: 10px;">${e.amount} د.إ</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            ` : ''}

            <div class="report-section" style="text-align: center; padding: 30px 0; border-top: 2px solid #d4af37; margin-top: 30px;">
                <h3 style="color: #d4af37; font-size: 18px;"><i class="fas fa-hotel"></i> منتجع صحي</h3>
                <p style="color: #999; margin-top: 10px;">نظام إدارة فاخر متكامل</p>
            </div>
        `;
    }

    exportPDF() {
        alert('تصدير PDF: سيتم تحويل التقرير الحالي إلى ملف PDF');
        const element = document.getElementById('reportContent');
        const opt = {
            margin: 10,
            filename: 'spa-report.pdf',
            image: { type: 'jpeg', quality: 0.98 },
            html2canvas: { scale: 2 },
            jsPDF: { orientation: 'portrait', unit: 'mm', format: 'a4' }
        };
    }

    // ============= SETTINGS =============

    switchTab(e) {
        const tabId = e.target.dataset.tab;
        document.querySelectorAll('.tab-button').forEach(btn => btn.classList.remove('active'));
        e.target.classList.add('active');
        document.querySelectorAll('.tab-content').forEach(tab => tab.classList.remove('active'));
        document.getElementById(tabId).classList.add('active');
    }

    loadServicesList() {
        try {
            const data = this.getData();
            const list = document.getElementById('servicesList');
            
            if (!list) {
                console.warn('servicesList element not found');
                return;
            }
            
            list.innerHTML = data.serviceTypes.map((service, index) => `
                <div class="settings-item">
                    <div class="settings-item-info">
                        <div class="settings-item-name">${service.name}</div>
                        <div class="settings-item-value">السعر: ${service.price} د.إ</div>
                    </div>
                    <button class="btn btn-secondary btn-small" onclick="app.deleteServiceType(${index})">حذف</button>
                </div>
            `).join('');
        } catch (error) {
            console.error('Error in loadServicesList:', error);
        }
    }

    addServiceType() {
        const name = document.getElementById('serviceName').value;
        const price = document.getElementById('servicePrice').value;

        if (!name || !price) {
            alert('الرجاء ملء جميع الحقول');
            return;
        }

        const data = this.getData();
        data.serviceTypes.push({ name, price: parseFloat(price) });
        this.saveData(data);

        document.getElementById('serviceName').value = '';
        document.getElementById('servicePrice').value = '';
        this.loadServicesList();
        this.triggerDataUpdate();
    }

    deleteServiceType(index) {
        const data = this.getData();
        data.serviceTypes.splice(index, 1);
        this.saveData(data);
        this.loadServicesList();
        this.triggerDataUpdate();
    }

    loadPaymentMethods() {
        try {
            const data = this.getData();
            const list = document.getElementById('paymentMethods');
            
            if (!list) {
                console.warn('paymentMethods element not found');
                return;
            }
            
            list.innerHTML = data.paymentMethods.map((method, index) => `
                <div class="settings-item">
                    <div class="settings-item-info">
                        <div class="settings-item-name">${method}</div>
                    </div>
                </div>
            `).join('');
        } catch (error) {
            console.error('Error in loadPaymentMethods:', error);
        }
    }

    saveSpaName() {
        const spaName = document.getElementById('spaName').value;
        if (!spaName) {
            alert('الرجاء إدخال اسم المنتجع');
            return;
        }

        const data = this.getData();
        data.spaName = spaName;
        this.saveData(data);
        alert('تم حفظ التغييرات بنجاح');
        this.triggerDataUpdate();
    }

    // ============= ADVANCED FINANCIAL REPORTS =============

    initializeAdvancedReports() {
        if (!this.reportFilters) {
            this.reportFilters = {
                period: 'today',
                startDate: new Date().toISOString().split('T')[0],
                endDate: new Date().toISOString().split('T')[0],
                service: '',
                employee: '',
                paymentMethod: ''
            };
        }
        
        try {
            if (!this.advancedReportsInitialized) {
                this.setupAdvancedReportsListeners();
                this.advancedReportsInitialized = true;
            }
            this.loadFilterOptions();
            this.applyReportFilters();
            console.log('✓ تم تهيئة قسم التقارير بنجاح');
        } catch (e) {
            console.error('خطأ في تهيئة قسم التقارير:', e);
        }
    }

    setupAdvancedReportsListeners() {
        const periodSelect = document.getElementById('reportPeriod');
        if (periodSelect) {
            periodSelect.addEventListener('change', (e) => this.handlePeriodChange(e));
        }

        const applyBtn = document.getElementById('applyFiltersBtn');
        if (applyBtn) {
            applyBtn.addEventListener('click', () => this.applyReportFilters());
        }

        const resetBtn = document.getElementById('resetFiltersBtn');
        if (resetBtn) {
            resetBtn.addEventListener('click', () => this.resetReportFilters());
        }

        const revenueSearch = document.getElementById('revenueSearchBox');
        if (revenueSearch) {
            revenueSearch.addEventListener('input', (e) => this.searchRevenueTable(e.target.value));
        }

        const expenseSearch = document.getElementById('expenseSearchBox');
        if (expenseSearch) {
            expenseSearch.addEventListener('input', (e) => this.searchExpenseTable(e.target.value));
        }

        document.getElementById('exportRevenueExcel')?.addEventListener('click', () => this.exportRevenueExcel());
        document.getElementById('exportRevenueCSV')?.addEventListener('click', () => this.exportRevenueCSV());
        document.getElementById('exportExpenseExcel')?.addEventListener('click', () => this.exportExpenseExcel());
        document.getElementById('exportExpenseCSV')?.addEventListener('click', () => this.exportExpenseCSV());

        document.getElementById('savReportBtn')?.addEventListener('click', () => this.saveReport());
        document.getElementById('printReportBtn')?.addEventListener('click', () => window.print());
        document.getElementById('exportFullPdfBtn')?.addEventListener('click', () => this.exportFullPDF());
        document.getElementById('viewSavedReportsBtn')?.addEventListener('click', () => this.showSavedReports());
    }

    loadFilterOptions() {
        try {
            const data = this.getData();
            const allEmployees = new Set();
            
            if (data.services && Array.isArray(data.services)) {
                data.services.forEach(s => {
                    if (s.employee) allEmployees.add(s.employee);
                });
            }

            const serviceSelect = document.getElementById('filterService');
            if (serviceSelect) {
                serviceSelect.innerHTML = '<option value="">جميع الخدمات</option>' + 
                    (data.serviceTypes && Array.isArray(data.serviceTypes) 
                        ? data.serviceTypes.map(s => `<option value="${s.name}">${s.name}</option>`).join('')
                        : '');
            }

            const employeeSelect = document.getElementById('filterEmployee');
            if (employeeSelect) {
                employeeSelect.innerHTML = '<option value="">جميع الموظفين</option>' + 
                    Array.from(allEmployees).map(e => `<option value="${e}">${e}</option>`).join('');
            }

            const paymentSelect = document.getElementById('filterPaymentMethod');
            if (paymentSelect) {
                paymentSelect.innerHTML = '<option value="">جميع الطرق</option>' + 
                    (data.paymentMethods && Array.isArray(data.paymentMethods)
                        ? data.paymentMethods.map(p => `<option value="${p}">${p}</option>`).join('')
                        : '');
            }
        } catch (e) {
            console.error('خطأ في تحميل خيارات الفلاتر:', e);
        }
    }

    handlePeriodChange(e) {
        const period = e.target.value;
        const customRange = document.getElementById('customDateRange');
        const customRangeTo = document.getElementById('customDateRangeTo');
        
        if (period === 'custom') {
            customRange.style.display = 'block';
            customRangeTo.style.display = 'block';
        } else {
            customRange.style.display = 'none';
            customRangeTo.style.display = 'none';
        }
        
        this.reportFilters.period = period;
        this.applyReportFilters();
    }

    getFilteredData() {
        const data = this.getData();
        let filteredServices = data.services && Array.isArray(data.services) ? [...data.services] : [];
        let filteredExpenses = data.expenses && Array.isArray(data.expenses) ? [...data.expenses] : [];

        try {
            const dateRange = this.getDateRange();
            const startDate = new Date(dateRange.start);
            startDate.setHours(0, 0, 0, 0);
            const endDate = new Date(dateRange.end);
            endDate.setHours(23, 59, 59, 999);

            // للفترة اليومية، نستخدم مقارنة التواريخ بدون الوقت
            if (this.reportFilters.period === 'today') {
                const today = new Date();
                const todayString = today.toDateString();

                filteredServices = filteredServices.filter(s => {
                    if (!s.date) return false;
                    const serviceDate = new Date(s.date);
                    if (isNaN(serviceDate.getTime())) return false;
                    return serviceDate.toDateString() === todayString;
                });

                filteredExpenses = filteredExpenses.filter(e => {
                    if (!e.date) return false;
                    const expenseDate = new Date(e.date);
                    if (isNaN(expenseDate.getTime())) return false;
                    return expenseDate.toDateString() === todayString;
                });
            } else {
                // للفترات الأخرى، نستخدم النطاق الزمني
                filteredServices = filteredServices.filter(s => {
                    if (!s.date) return false;
                    const serviceDate = new Date(s.date);
                    if (isNaN(serviceDate.getTime())) return false;
                    return serviceDate >= startDate && serviceDate <= endDate;
                });

                filteredExpenses = filteredExpenses.filter(e => {
                    if (!e.date) return false;
                    const expenseDate = new Date(e.date);
                    if (isNaN(expenseDate.getTime())) return false;
                    return expenseDate >= startDate && expenseDate <= endDate;
                });
            }

            if (this.reportFilters.service && this.reportFilters.service !== '') {
                filteredServices = filteredServices.filter(s => s.serviceType === this.reportFilters.service);
            }
            if (this.reportFilters.employee && this.reportFilters.employee !== '') {
                filteredServices = filteredServices.filter(s => s.employee === this.reportFilters.employee);
            }
            if (this.reportFilters.paymentMethod && this.reportFilters.paymentMethod !== '') {
                filteredServices = filteredServices.filter(s => s.paymentMethod === this.reportFilters.paymentMethod);
            }
        } catch (e) {
            console.error('خطأ في تصفية البيانات:', e);
        }

        return { services: filteredServices, expenses: filteredExpenses };
    }

    getDateRange() {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const period = this.reportFilters.period;

        switch(period) {
            case 'today':
                return { start: today.toISOString().split('T')[0], end: today.toISOString().split('T')[0] };
            case 'week':
                const weekStart = new Date(today);
                weekStart.setDate(today.getDate() - today.getDay());
                const weekEnd = new Date(weekStart);
                weekEnd.setDate(weekStart.getDate() + 6);
                return { start: weekStart.toISOString().split('T')[0], end: weekEnd.toISOString().split('T')[0] };
            case 'month':
                const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
                const monthEnd = new Date(today.getFullYear(), today.getMonth() + 1, 0);
                return { start: monthStart.toISOString().split('T')[0], end: monthEnd.toISOString().split('T')[0] };
            case 'custom':
                return { 
                    start: document.getElementById('startDate').value || today.toISOString().split('T')[0],
                    end: document.getElementById('endDate').value || today.toISOString().split('T')[0]
                };
            default:
                return { start: today.toISOString().split('T')[0], end: today.toISOString().split('T')[0] };
        }
    }

    applyReportFilters() {
        try {
            const serviceSelect = document.getElementById('filterService');
            const employeeSelect = document.getElementById('filterEmployee');
            const paymentSelect = document.getElementById('filterPaymentMethod');
            const periodSelect = document.getElementById('reportPeriod');
            
            if (serviceSelect) this.reportFilters.service = serviceSelect.value;
            if (employeeSelect) this.reportFilters.employee = employeeSelect.value;
            if (paymentSelect) this.reportFilters.paymentMethod = paymentSelect.value;
            if (periodSelect) this.reportFilters.period = periodSelect.value;

            this.updateReportStatistics();
            this.loadRevenueTable();
            this.loadExpenseTable();
            this.initializeCharts();
        } catch (e) {
            console.error('خطأ في تطبيق فلاتر التقارير:', e);
        }
    }

    resetReportFilters() {
        this.reportFilters = {
            period: 'today',
            startDate: new Date().toISOString().split('T')[0],
            endDate: new Date().toISOString().split('T')[0],
            service: '',
            employee: '',
            paymentMethod: ''
        };

        const periodSelect = document.getElementById('reportPeriod');
        const serviceSelect = document.getElementById('filterService');
        const employeeSelect = document.getElementById('filterEmployee');
        const paymentSelect = document.getElementById('filterPaymentMethod');
        
        if (periodSelect) periodSelect.value = 'today';
        if (serviceSelect) serviceSelect.value = '';
        if (employeeSelect) employeeSelect.value = '';
        if (paymentSelect) paymentSelect.value = '';

        const customRange = document.getElementById('customDateRange');
        const customRangeTo = document.getElementById('customDateRangeTo');
        if (customRange) customRange.style.display = 'none';
        if (customRangeTo) customRangeTo.style.display = 'none';

        this.applyReportFilters();
    }

    updateReportStatistics() {
        try {
            const { services, expenses } = this.getFilteredData();
            
            const totalRevenue = services.reduce((sum, s) => sum + (parseFloat(s.amount) || 0), 0);
            const totalExpenses = expenses.reduce((sum, e) => sum + (parseFloat(e.amount) || 0), 0);
            const customersCount = new Set(services.filter(s => s.customerName).map(s => s.customerName)).size;
            const netProfit = totalRevenue - totalExpenses;

            const revenueEl = document.getElementById('reportTotalRevenue');
            const expensesEl = document.getElementById('reportTotalExpenses');
            const customersEl = document.getElementById('reportCustomersCount');
            const profitEl = document.getElementById('reportNetProfit');

            if (revenueEl) revenueEl.textContent = `${totalRevenue.toFixed(2)} د.إ`;
            if (expensesEl) expensesEl.textContent = `${totalExpenses.toFixed(2)} د.إ`;
            if (customersEl) customersEl.textContent = customersCount;
            if (profitEl) profitEl.textContent = `${netProfit.toFixed(2)} د.إ`;
        } catch (e) {
            console.error('خطأ في تحديث إحصائيات التقارير:', e);
        }
    }

    loadRevenueTable() {
        const { services } = this.getFilteredData();
        const tbody = document.getElementById('revenueTableBody');
        const noData = document.getElementById('noRevenueData');

        if (services.length === 0) {
            tbody.innerHTML = '';
            noData.style.display = 'block';
            return;
        }

        noData.style.display = 'none';
        tbody.innerHTML = services.map((service, index) => {
            let dateStr = '-';
            try {
                if (service.date) {
                    const dateObj = new Date(service.date);
                    if (!isNaN(dateObj.getTime())) {
                        dateStr = dateObj.toLocaleString('ar-AE');
                    }
                }
            } catch (e) {
                console.warn('خطأ في معالجة التاريخ:', service.date);
            }
            return `
            <tr>
                <td>${index + 1}</td>
                <td>${service.customerName || '-'}</td>
                <td>${service.serviceType || '-'}</td>
                <td>${service.employee || '-'}</td>
                <td>${service.amount || '0'} د.إ</td>
                <td>${service.paymentMethod || '-'}</td>
                <td>${dateStr}</td>
            </tr>
        `}).join('');
    }

    loadExpenseTable() {
        const { expenses } = this.getFilteredData();
        const tbody = document.getElementById('expenseTableBody');
        const noData = document.getElementById('noExpenseData');

        if (expenses.length === 0) {
            tbody.innerHTML = '';
            noData.style.display = 'block';
            return;
        }

        noData.style.display = 'none';
        tbody.innerHTML = expenses.map((expense, index) => {
            let dateStr = '-';
            try {
                if (expense.date) {
                    const dateObj = new Date(expense.date);
                    if (!isNaN(dateObj.getTime())) {
                        dateStr = dateObj.toLocaleString('ar-AE');
                    }
                }
            } catch (e) {
                console.warn('خطأ في معالجة التاريخ:', expense.date);
            }
            return `
            <tr>
                <td>${index + 1}</td>
                <td>${expense.type || '-'}</td>
                <td>${expense.amount || '0'} د.إ</td>
                <td>${dateStr}</td>
                <td>${expense.notes || '-'}</td>
            </tr>
        `}).join('');
    }

    searchRevenueTable(searchTerm) {
        const tbody = document.getElementById('revenueTableBody');
        const rows = tbody.querySelectorAll('tr');
        
        rows.forEach(row => {
            const text = row.textContent.toLowerCase();
            row.style.display = text.includes(searchTerm.toLowerCase()) ? '' : 'none';
        });
    }

    searchExpenseTable(searchTerm) {
        const tbody = document.getElementById('expenseTableBody');
        const rows = tbody.querySelectorAll('tr');
        
        rows.forEach(row => {
            const text = row.textContent.toLowerCase();
            row.style.display = text.includes(searchTerm.toLowerCase()) ? '' : 'none';
        });
    }

    initializeCharts() {
        try {
            this.destroyCharts();
            const { services, expenses } = this.getFilteredData();

            this.createRevenueChart(services);
            this.createServiceChart(services);
            this.createPaymentChart(services);
            this.createExpenseChart(expenses);
        } catch (e) {
            console.error('خطأ في تهيئة الرسوم البيانية:', e);
        }
    }

    destroyCharts() {
        if (window.revenueChartInstance) window.revenueChartInstance.destroy();
        if (window.serviceChartInstance) window.serviceChartInstance.destroy();
        if (window.paymentChartInstance) window.paymentChartInstance.destroy();
        if (window.expenseChartInstance) window.expenseChartInstance.destroy();
    }

    createRevenueChart(services) {
        const ctx = document.getElementById('revenueChart');
        if (!ctx) return;

        const dates = {};
        services.forEach(s => {
            try {
                if (!s.date) return;
                const dateObj = new Date(s.date);
                if (isNaN(dateObj.getTime())) {
                    console.warn('تاريخ غير صحيح:', s.date);
                    return;
                }
                const date = dateObj.toLocaleDateString('ar-AE');
                dates[date] = (dates[date] || 0) + (parseFloat(s.amount) || 0);
            } catch (e) {
                console.error('خطأ في معالجة التاريخ:', s.date, e);
            }
        });

        const labels = Object.keys(dates).length > 0 ? Object.keys(dates) : ['لا توجد بيانات'];
        const data = Object.keys(dates).length > 0 ? Object.values(dates) : [0];

        window.revenueChartInstance = new Chart(ctx, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [{
                    label: 'الإيرادات (د.إ)',
                    data: data,
                    borderColor: '#d4af37',
                    backgroundColor: 'rgba(212, 175, 55, 0.1)',
                    borderWidth: 3,
                    fill: true,
                    tension: 0.4,
                    pointBackgroundColor: '#d4af37',
                    pointBorderColor: '#fff',
                    pointBorderWidth: 2,
                    pointRadius: 5,
                    pointHoverRadius: 7
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                plugins: {
                    legend: {
                        labels: { font: { family: 'Arial', size: 12 }, color: '#2c2c2c' }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: { color: '#999' }
                    },
                    x: {
                        ticks: { color: '#999' }
                    }
                }
            }
        });
    }

    createServiceChart(services) {
        const ctx = document.getElementById('serviceChart');
        if (!ctx) return;

        const serviceData = {};
        services.forEach(s => {
            if (s.serviceType) {
                serviceData[s.serviceType] = (serviceData[s.serviceType] || 0) + (parseFloat(s.amount) || 0);
            }
        });

        const labels = Object.keys(serviceData).length > 0 ? Object.keys(serviceData) : ['لا توجد بيانات'];
        const data = Object.keys(serviceData).length > 0 ? Object.values(serviceData) : [0];
        const colors = ['#d4af37', '#ff9800', '#4caf50', '#2196f3', '#9c27b0', '#f44336'];
        
        window.serviceChartInstance = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: labels,
                datasets: [{
                    data: data,
                    backgroundColor: colors.slice(0, labels.length),
                    borderColor: '#fff',
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: { font: { size: 11 }, color: '#2c2c2c' }
                    }
                }
            }
        });
    }

    createPaymentChart(services) {
        const ctx = document.getElementById('paymentChart');
        if (!ctx) return;

        const paymentData = {};
        services.forEach(s => {
            if (s.paymentMethod) {
                paymentData[s.paymentMethod] = (paymentData[s.paymentMethod] || 0) + (parseFloat(s.amount) || 0);
            }
        });

        const labels = Object.keys(paymentData).length > 0 ? Object.keys(paymentData) : ['لا توجد بيانات'];
        const data = Object.keys(paymentData).length > 0 ? Object.values(paymentData) : [0];
        const colors = ['#d4af37', '#ff9800', '#4caf50', '#2196f3', '#9c27b0'];
        
        window.paymentChartInstance = new Chart(ctx, {
            type: 'pie',
            data: {
                labels: labels,
                datasets: [{
                    data: data,
                    backgroundColor: colors.slice(0, labels.length),
                    borderColor: '#fff',
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: { font: { size: 11 }, color: '#2c2c2c' }
                    }
                }
            }
        });
    }

    createExpenseChart(expenses) {
        const ctx = document.getElementById('expenseChart');
        if (!ctx) return;

        const expenseData = {};
        expenses.forEach(e => {
            if (e.type) {
                expenseData[e.type] = (expenseData[e.type] || 0) + (parseFloat(e.amount) || 0);
            }
        });

        const labels = Object.keys(expenseData).length > 0 ? Object.keys(expenseData) : ['لا توجد بيانات'];
        const data = Object.keys(expenseData).length > 0 ? Object.values(expenseData) : [0];
        const colors = ['#f44336', '#ff9800', '#ff5722', '#d32f2f'];
        
        window.expenseChartInstance = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [{
                    label: 'المصروفات (د.إ)',
                    data: data,
                    backgroundColor: colors.slice(0, labels.length),
                    borderColor: '#fff',
                    borderWidth: 1
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                indexAxis: 'y',
                plugins: {
                    legend: {
                        labels: { font: { size: 11 }, color: '#2c2c2c' }
                    }
                },
                scales: {
                    x: {
                        ticks: { color: '#999' }
                    },
                    y: {
                        ticks: { color: '#999' }
                    }
                }
            }
        });
    }

    exportRevenueExcel() {
        try {
            const { services } = this.getFilteredData();
            const headers = ['#', 'العميل', 'الخدمة', 'الموظف', 'المبلغ', 'طريقة الدفع', 'التاريخ'];
            const data = services.map((s, i) => {
                let dateStr = '-';
                try {
                    if (s.date) {
                        const dateObj = new Date(s.date);
                        if (!isNaN(dateObj.getTime())) {
                            dateStr = dateObj.toLocaleString('ar-AE');
                        }
                    }
                } catch (e) {
                    console.warn('خطأ في معالجة التاريخ:', s.date);
                }
                return [
                    i + 1,
                    s.customerName || '-',
                    s.serviceType || '-',
                    s.employee || '-',
                    s.amount || '0',
                    s.paymentMethod || '-',
                    dateStr
                ];
            });

            this.downloadExcel(headers, data, 'تقرير_الإيرادات.xlsx');
        } catch (e) {
            console.error('خطأ في تصدير الإيرادات:', e);
            alert('حدث خطأ في تصدير الإيرادات');
        }
    }

    exportExpenseExcel() {
        try {
            const { expenses } = this.getFilteredData();
            const headers = ['#', 'نوع المصروف', 'المبلغ', 'التاريخ', 'الملاحظات'];
            const data = expenses.map((e, i) => {
                let dateStr = '-';
                try {
                    if (e.date) {
                        const dateObj = new Date(e.date);
                        if (!isNaN(dateObj.getTime())) {
                            dateStr = dateObj.toLocaleString('ar-AE');
                        }
                    }
                } catch (err) {
                    console.warn('خطأ في معالجة التاريخ:', e.date);
                }
                return [
                    i + 1,
                    e.type || '-',
                    e.amount || '0',
                    dateStr,
                    e.notes || '-'
                ];
            });

            this.downloadExcel(headers, data, 'تقرير_المصروفات.xlsx');
        } catch (e) {
            console.error('خطأ في تصدير المصروفات:', e);
            alert('حدث خطأ في تصدير المصروفات');
        }
    }

    exportRevenueCSV() {
        try {
            const { services } = this.getFilteredData();
            const csv = ['#,العميل,الخدمة,الموظف,المبلغ,طريقة الدفع,التاريخ'];
            services.forEach((s, i) => {
                let dateStr = '-';
                try {
                    if (s.date) {
                        const dateObj = new Date(s.date);
                        if (!isNaN(dateObj.getTime())) {
                            dateStr = dateObj.toLocaleString('ar-AE');
                        }
                    }
                } catch (err) {
                    console.warn('خطأ في معالجة التاريخ:', s.date);
                }
                csv.push(`${i + 1},"${s.customerName || '-'}","${s.serviceType || '-'}","${s.employee || '-'}",${s.amount || '0'},"${s.paymentMethod || '-'}","${dateStr}"`);
            });

            this.downloadFile(csv.join('\n'), 'تقرير_الإيرادات.csv', 'text/csv');
        } catch (e) {
            console.error('خطأ في تصدير الإيرادات CSV:', e);
            alert('حدث خطأ في تصدير الإيرادات');
        }
    }

    exportExpenseCSV() {
        try {
            const { expenses } = this.getFilteredData();
            const csv = ['#,نوع المصروف,المبلغ,التاريخ,الملاحظات'];
            expenses.forEach((e, i) => {
                let dateStr = '-';
                try {
                    if (e.date) {
                        const dateObj = new Date(e.date);
                        if (!isNaN(dateObj.getTime())) {
                            dateStr = dateObj.toLocaleString('ar-AE');
                        }
                    }
                } catch (err) {
                    console.warn('خطأ في معالجة التاريخ:', e.date);
                }
                csv.push(`${i + 1},"${e.type || '-'}",${e.amount || '0'},"${dateStr}","${e.notes || '-'}"`);
            });

            this.downloadFile(csv.join('\n'), 'تقرير_المصروفات.csv', 'text/csv');
        } catch (e) {
            console.error('خطأ في تصدير المصروفات CSV:', e);
            alert('حدث خطأ في تصدير المصروفات');
        }
    }

    downloadExcel(headers, data, filename) {
        try {
            if (!headers || !Array.isArray(headers)) {
                throw new Error('رؤوس التقرير غير صحيحة');
            }
            if (!data || !Array.isArray(data)) {
                throw new Error('بيانات التقرير غير صحيحة');
            }
            
            const ws = XLSX.utils.aoa_to_sheet([headers, ...data]);
            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, 'التقرير');
            XLSX.writeFile(wb, filename);
        } catch (e) {
            console.error('خطأ في تنزيل Excel:', e);
            alert('حدث خطأ في تنزيل الملف');
        }
    }

    downloadFile(content, filename, type) {
        try {
            if (!content) {
                throw new Error('محتوى الملف فارغ');
            }
            if (!filename) {
                throw new Error('اسم الملف غير محدد');
            }
            
            const blob = new Blob(['\ufeff' + content], { type });
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = filename;
            link.click();
            window.URL.revokeObjectURL(url);
        } catch (e) {
            console.error('خطأ في تنزيل الملف:', e);
            alert('حدث خطأ في تنزيل الملف');
        }
    }

    exportFullPDF() {
        try {
            const element = document.getElementById('reportsPage');
            if (!element) {
                throw new Error('لم يتم العثور على صفحة التقارير');
            }
            
            const opt = {
                margin: 10,
                filename: 'تقرير_شامل.pdf',
                image: { type: 'jpeg', quality: 0.98 },
                html2canvas: { scale: 2 },
                jsPDF: { orientation: 'portrait', unit: 'mm', format: 'a4' }
            };
            html2pdf().set(opt).from(element).save();
        } catch (e) {
            console.error('خطأ في تصدير PDF:', e);
            alert('حدث خطأ في تصدير PDF');
        }
    }

    saveReport() {
        try {
            const reportName = prompt('أدخل اسم التقرير:');
            if (!reportName || reportName.trim() === '') return;

            const data = this.getData();
            if (!data.savedReports) data.savedReports = [];

            const report = {
                id: Date.now(),
                name: reportName.trim(),
                filters: { ...this.reportFilters },
                createdAt: new Date().toISOString()
            };

            data.savedReports.push(report);
            this.saveData(data);
            alert('تم حفظ التقرير بنجاح');
            console.log('✓ تم حفظ التقرير:', report.id);
        } catch (e) {
            console.error('خطأ في حفظ التقرير:', e);
            alert('حدث خطأ في حفظ التقرير');
        }
    }

    showSavedReports() {
        try {
            const data = this.getData();
            const modal = document.getElementById('savedReportsModal');
            const list = document.getElementById('savedReportsList');

            if (!modal || !list) {
                throw new Error('لم يتم العثور على عنصر المودال');
            }

            if (!data.savedReports || data.savedReports.length === 0) {
                list.innerHTML = '<p class="empty-state">لا توجد تقارير محفوظة</p>';
            } else {
                list.innerHTML = data.savedReports.map(report => {
                    let createdDate = '-';
                    try {
                        createdDate = new Date(report.createdAt).toLocaleString('ar-AE');
                    } catch (e) {
                        console.warn('خطأ في معالجة التاريخ:', report.createdAt);
                    }
                    return `
                        <div class="saved-report-item">
                            <div class="saved-report-info">
                                <h4>${report.name || 'بدون اسم'}</h4>
                                <p>تم الإنشاء: ${createdDate}</p>
                            </div>
                            <div class="saved-report-actions">
                                <button class="btn btn-secondary btn-small" onclick="app.loadSavedReport(${report.id})">فتح</button>
                                <button class="btn btn-danger btn-small" onclick="app.deleteSavedReport(${report.id})">حذف</button>
                            </div>
                        </div>
                    `;
                }).join('');
            }

            modal.style.display = 'flex';
        } catch (e) {
            console.error('خطأ في عرض التقارير المحفوظة:', e);
            alert('حدث خطأ في عرض التقارير المحفوظة');
        }
    }

    loadSavedReport(id) {
        try {
            const data = this.getData();
            const report = data.savedReports && data.savedReports.find(r => r.id === id);
            
            if (!report) {
                throw new Error('لم يتم العثور على التقرير');
            }

            this.reportFilters = { ...report.filters };
            
            const periodSelect = document.getElementById('reportPeriod');
            const serviceSelect = document.getElementById('filterService');
            const employeeSelect = document.getElementById('filterEmployee');
            const paymentSelect = document.getElementById('filterPaymentMethod');
            
            if (periodSelect) periodSelect.value = report.filters.period || 'today';
            if (serviceSelect) serviceSelect.value = report.filters.service || '';
            if (employeeSelect) employeeSelect.value = report.filters.employee || '';
            if (paymentSelect) paymentSelect.value = report.filters.paymentMethod || '';
            
            this.closeSavedReportsModal();
            this.applyReportFilters();
            console.log('✓ تم تحميل التقرير المحفوظ:', id);
        } catch (e) {
            console.error('خطأ في تحميل التقرير:', e);
            alert('حدث خطأ في تحميل التقرير');
        }
    }

    deleteSavedReport(id) {
        try {
            if (!confirm('هل تريد حذف هذا التقرير؟')) return;
            
            const data = this.getData();
            if (!data.savedReports) data.savedReports = [];
            
            const initialLength = data.savedReports.length;
            data.savedReports = data.savedReports.filter(r => r.id !== id);
            
            if (data.savedReports.length < initialLength) {
                this.saveData(data);
                this.showSavedReports();
                console.log('✓ تم حذف التقرير:', id);
            } else {
                throw new Error('لم يتم حذف التقرير');
            }
        } catch (e) {
            console.error('خطأ في حذف التقرير:', e);
            alert('حدث خطأ في حذف التقرير');
        }
    }

    closeSavedReportsModal() {
        try {
            const modal = document.getElementById('savedReportsModal');
            if (modal) modal.style.display = 'none';
        } catch (e) {
            console.error('خطأ في إغلاق المودال:', e);
        }
    }

    // ============= SIDEBAR TOGGLE =============

    toggleSidebar() {
        const sidebar = document.querySelector('.sidebar');
        const mainContent = document.querySelector('.main-content');
        const toggleBtn = document.getElementById('sidebarToggle');
        const icon = toggleBtn.querySelector('i');

        if (sidebar.classList.contains('collapsed')) {
            sidebar.classList.remove('collapsed');
            mainContent.classList.remove('sidebar-collapsed');
            icon.className = 'fas fa-bars';
        } else {
            sidebar.classList.add('collapsed');
            mainContent.classList.add('sidebar-collapsed');
            icon.className = 'fas fa-times';
        }
    }

    // ============= UTILITIES =============

    updateDate() {
        const now = new Date();
        const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' };
        document.getElementById('currentDate').textContent = now.toLocaleDateString('ar-AE', options);
    }
}

// ============= INITIALIZATION =============

let app;

function initializeApp() {
    try {
        app = new SpaApp();
        app.showMainApp();
        console.log('✓ تم تهيئة التطبيق بنجاح');
    } catch (error) {
        console.error('خطأ في تهيئة التطبيق:', error);
        setTimeout(initializeApp, 1000);
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeApp);
} else {
    initializeApp();
}

window.addEventListener('error', (event) => {
    console.error('Error caught:', event.error);
    if (app) {
        setTimeout(() => location.reload(), 2000);
    }
});

window.addEventListener('unhandledrejection', (event) => {
    console.error('Unhandled rejection:', event.reason);
});
