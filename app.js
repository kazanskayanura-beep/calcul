// Определяем уровень клиента из глобальной переменной или URL
const clientLevel = window.CLIENT_LEVEL || (() => {
    const urlParams = new URLSearchParams(window.location.search);
    return urlParams.get('level') || 'gold';
})(); // gold, platinum, diamond

// Маппинг уровней клиентов
const levelMap = {
    'gold': 'Золото',
    'platinum': 'Платина',
    'diamond': 'Бриллиант'
};

const levelKeyMap = {
    'gold': 'Золото, руб',
    'platinum': 'Платина, руб',
    'diamond': 'Бриллиант, руб'
};

let products = [];
let cart = {};
let filteredProducts = [];
let searchQuery = '';
let selectedCategory = '';

// Загрузка данных
async function loadProducts() {
    try {
        const response = await fetch('calcul.json');
        products = await response.json();
        filteredProducts = products;
        populateCategoryFilter();
        renderProducts();
    } catch (error) {
        console.error('Ошибка загрузки данных:', error);
        document.getElementById('products-container').innerHTML = 
            '<p style="text-align: center; padding: 40px; color: #ff4444;">Ошибка загрузки данных</p>';
    }
}

// Заполнение фильтра категорий
function populateCategoryFilter() {
    const categories = [...new Set(products.map(p => p.category))].sort();
    const filterSelect = document.getElementById('category-filter');
    if (filterSelect) {
        categories.forEach(category => {
            const option = document.createElement('option');
            option.value = category;
            option.textContent = category;
            filterSelect.appendChild(option);
        });
    }
}

// Обработка поиска
function handleSearch() {
    searchQuery = document.getElementById('search-input').value.toLowerCase().trim();
    applyFilters();
}

// Обработка фильтра
function handleFilter() {
    selectedCategory = document.getElementById('category-filter').value;
    applyFilters();
}

// Применение фильтров
function applyFilters() {
    filteredProducts = products.filter(product => {
        // Фильтр по категории
        if (selectedCategory && product.category !== selectedCategory) {
            return false;
        }
        
        // Фильтр по поисковому запросу
        if (searchQuery) {
            const nameMatch = product.name.toLowerCase().includes(searchQuery);
            const categoryMatch = product.category.toLowerCase().includes(searchQuery);
            const subcategoryMatch = product.subcategory.toLowerCase().includes(searchQuery);
            if (!nameMatch && !categoryMatch && !subcategoryMatch) {
                return false;
            }
        }
        
        return true;
    });
    
    renderProducts();
}

// Группировка товаров по категориям и подкатегориям
function groupProducts(products) {
    const grouped = {};
    
    products.forEach(product => {
        const category = product.category;
        const subcategory = product.subcategory;
        
        if (!grouped[category]) {
            grouped[category] = {};
        }
        
        if (!grouped[category][subcategory]) {
            grouped[category][subcategory] = [];
        }
        
        grouped[category][subcategory].push(product);
    });
    
    return grouped;
}

// Получение цены для товара
function getProductPrice(product) {
    const prices = product.price;
    const levelKey = levelKeyMap[clientLevel];
    
    // Если есть условия (акции) - показываем все цены как есть
    if (prices['*Условия']) {
        return {
            rrc: prices['РРЦ, руб'],
            current: prices['РРЦ, руб'], // Для товаров с условиями используем РРЦ как основную
            hasConditions: true,
            conditions: prices['*Условия'],
            discountPrice: prices['*Со скидкой 5%'],
            promoPrice: prices['*С акцией 3+1']
        };
    }
    
    // Если есть цены для уровня клиента
    if (prices[levelKey]) {
        return {
            rrc: prices['РРЦ, руб'],
            current: prices[levelKey],
            hasConditions: false
        };
    }
    
    // По умолчанию РРЦ
    return {
        rrc: prices['РРЦ, руб'],
        current: prices['РРЦ, руб'],
        hasConditions: false
    };
}

// Рендеринг товаров
function renderProducts() {
    const container = document.getElementById('products-container');
    const grouped = groupProducts(filteredProducts);
    
    if (filteredProducts.length === 0) {
        container.innerHTML = '<p style="text-align: center; padding: 40px; color: var(--gray-text);">Товары не найдены</p>';
        return;
    }
    
    let html = '';
    
    Object.keys(grouped).sort().forEach(category => {
        html += `<div class="category-section">
            <div class="category-header">${category}</div>`;
        
        Object.keys(grouped[category]).sort().forEach(subcategory => {
            html += `<div class="subcategory-header">${subcategory}</div>
            <div class="products-list">`;
            
            grouped[category][subcategory].forEach(product => {
                const priceInfo = getProductPrice(product);
                const quantity = cart[product.id] || 0;
                
                html += `<div class="product-item">
                    <div class="product-info">
                        <div class="product-name">${product.name}</div>
                        <div class="product-volume">${product.volume}</div>
                        <div class="product-price">
                            ${priceInfo.hasConditions ? `
                                <span class="price-rrc">РРЦ: ${formatPrice(priceInfo.rrc)}</span>
                                ${priceInfo.discountPrice ? `<span class="price-rrc">Со скидкой 5%: ${formatPrice(priceInfo.discountPrice)}</span>` : ''}
                                ${priceInfo.promoPrice ? `<span class="price-current">С акцией 3+1: ${formatPrice(priceInfo.promoPrice)}</span>` : ''}
                            ` : `
                                ${priceInfo.rrc && priceInfo.rrc !== priceInfo.current ? 
                                    `<span class="price-rrc">РРЦ: ${formatPrice(priceInfo.rrc)}</span>` : ''}
                                <span class="price-current">${formatPrice(priceInfo.current)}</span>
                            `}
                        </div>
                    </div>
                    <div class="product-actions">
                        ${quantity > 0 ? `
                            <div class="quantity-control">
                                <button class="quantity-btn" onclick="changeQuantity(${product.id}, -1)">−</button>
                                <span class="quantity-display">${quantity}</span>
                                <button class="quantity-btn" onclick="changeQuantity(${product.id}, 1)">+</button>
                            </div>
                        ` : `
                            <button class="add-btn" onclick="addToCart(${product.id})">+</button>
                        `}
                    </div>
                </div>`;
            });
            
            html += `</div>`;
        });
        
        html += `</div>`;
    });
    
    container.innerHTML = html;
}

// Форматирование цены
function formatPrice(price) {
    return new Intl.NumberFormat('ru-RU').format(price) + ' руб';
}

// Добавление в корзину
function addToCart(productId) {
    cart[productId] = (cart[productId] || 0) + 1;
    updateCart();
    renderProducts();
}

// Изменение количества
function changeQuantity(productId, delta) {
    cart[productId] = (cart[productId] || 0) + delta;
    if (cart[productId] <= 0) {
        delete cart[productId];
    }
    updateCart();
    renderProducts();
}

// Обновление корзины
function updateCart() {
    const cartCount = Object.values(cart).reduce((sum, qty) => sum + qty, 0);
    document.getElementById('cart-count').textContent = cartCount;
    
    renderCart();
}

// Рендеринг корзины
function renderCart() {
    const cartItems = document.getElementById('cart-items');
    const cartArray = Object.keys(cart).map(id => {
        const product = products.find(p => p.id === parseInt(id));
        return { product, quantity: cart[id] };
    }).filter(item => item.product);
    
    if (cartArray.length === 0) {
        cartItems.innerHTML = '<p style="text-align: center; color: var(--gray-text); padding: 40px;">Корзина пуста</p>';
        document.getElementById('rrc-sum').textContent = '0 руб';
        document.getElementById('final-sum').textContent = '0 руб';
        return;
    }
    
    let html = '';
    let totalRRC = 0;
    let totalCurrent = 0;
    
    cartArray.forEach(({ product, quantity }) => {
        const priceInfo = getProductPrice(product);
        // Для товаров с условиями используем РРЦ, так как конкретная цена зависит от условий
        const itemPrice = priceInfo.hasConditions ? priceInfo.rrc : priceInfo.current;
        const itemTotalRRC = priceInfo.rrc * quantity;
        const itemTotalCurrent = itemPrice * quantity;
        
        totalRRC += itemTotalRRC;
        totalCurrent += itemTotalCurrent;
        
        html += `<div class="cart-item">
            <div class="cart-item-info">
                <div class="cart-item-name">${product.name}</div>
                <div class="cart-item-volume">${product.volume}</div>
                <div class="cart-item-price">${formatPrice(itemTotalCurrent)} × ${quantity}</div>
            </div>
            <div class="cart-item-actions">
                <div class="quantity-control">
                    <button class="quantity-btn" onclick="changeQuantity(${product.id}, -1)">−</button>
                    <span class="quantity-display">${quantity}</span>
                    <button class="quantity-btn" onclick="changeQuantity(${product.id}, 1)">+</button>
                </div>
                <button class="remove-item-btn" onclick="removeFromCart(${product.id})" title="Удалить">🗑️</button>
            </div>
        </div>`;
    });
    
    cartItems.innerHTML = html;
    
    // Обновление итогов
    const showRRC = totalRRC !== totalCurrent;
    document.getElementById('rrc-total').style.display = showRRC ? 'flex' : 'none';
    document.getElementById('rrc-sum').textContent = formatPrice(totalRRC);
    document.getElementById('final-sum').textContent = formatPrice(totalCurrent);
}

// Удаление из корзины
function removeFromCart(productId) {
    delete cart[productId];
    updateCart();
    renderProducts();
}

// Открытие/закрытие корзины
function toggleCart() {
    const sidebar = document.getElementById('cart-sidebar');
    const overlay = document.getElementById('cart-overlay');
    
    sidebar.classList.toggle('open');
    overlay.classList.toggle('active');
}

// Скачивание корзины
async function downloadCart() {
    const customerName = document.getElementById('customer-name').value || 'Клиент';
    await generatePDF(customerName, true);
}

// Поделиться корзиной
async function shareCart() {
    const customerName = document.getElementById('customer-name').value || 'Клиент';
    const cartData = generateCartText(customerName);
    
    // Проверяем поддержку Web Share API
    if (navigator.share) {
        try {
            // Генерируем PDF файл (тот же, что и при скачивании)
            const pdfBlob = await generatePDF(customerName, false);
            const fileName = `заказ_${customerName}_${Date.now()}.pdf`;
            const file = new File([pdfBlob], fileName, { type: 'application/pdf' });
            
            // Пробуем поделиться PDF файлом
            if (navigator.canShare && navigator.canShare({ files: [file] })) {
                await navigator.share({
                    title: 'Заказ',
                    files: [file]
                });
                return;
            } else {
                // Если не поддерживается шаринг файлов, пробуем изображение
                try {
                    const blob = await generateImageBlob(customerName);
                    const imageFile = new File([blob], 'cart.png', { type: 'image/png' });
                    
                    if (navigator.canShare && navigator.canShare({ files: [imageFile] })) {
                        await navigator.share({
                            title: 'Заказ',
                            files: [imageFile]
                        });
                        return;
                    }
                } catch (imageError) {
                    console.error('Ошибка генерации изображения:', imageError);
                }
            }
        } catch (error) {
            // Если пользователь отменил или ошибка
            if (error.name === 'AbortError') {
                return;
            }
            console.error('Ошибка шаринга:', error);
        }
    }
    
    // Fallback: показываем модальное окно с опциями
    showShareModal(customerName, cartData);
}

// Показать модальное окно для шаринга
async function showShareModal(customerName, cartData) {
    // Создаем модальное окно
    const modal = document.createElement('div');
    modal.id = 'share-modal';
    modal.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0, 0, 0, 0.5);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 2000;
    `;
    
    // Генерируем PDF и изображение заранее
    let pdfBlob = null;
    let imageBlob = null;
    
    try {
        pdfBlob = await generatePDF(customerName, false);
        imageBlob = await generateImageBlob(customerName);
    } catch (error) {
        console.error('Ошибка генерации файлов:', error);
    }
    
    modal.innerHTML = `
        <div style="background: white; border-radius: 16px; padding: 30px; max-width: 400px; width: 90%; box-shadow: 0 8px 32px rgba(0,0,0,0.2);">
            <h2 style="color: var(--pink-accent); margin-bottom: 20px; font-size: 1.5rem;">Поделиться заказом</h2>
            <div style="display: flex; flex-direction: column; gap: 15px;">
                ${pdfBlob ? `
                    <button onclick="sharePDFFile()" style="display: flex; align-items: center; gap: 15px; padding: 15px; background: var(--pink-light); border: 1px solid var(--pink-medium); border-radius: 12px; color: var(--text-dark); font-weight: 600; cursor: pointer; font-size: 1rem; width: 100%;">
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                            <polyline points="14 2 14 8 20 8"></polyline>
                            <line x1="16" y1="13" x2="8" y2="13"></line>
                            <line x1="16" y1="17" x2="8" y2="17"></line>
                            <polyline points="10 9 9 9 8 9"></polyline>
                        </svg>
                        Поделиться PDF
                    </button>
                ` : ''}
                ${imageBlob ? `
                    <button onclick="shareImageFile()" style="display: flex; align-items: center; gap: 15px; padding: 15px; background: var(--pink-light); border: 1px solid var(--pink-medium); border-radius: 12px; color: var(--text-dark); font-weight: 600; cursor: pointer; font-size: 1rem; width: 100%;">
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
                            <circle cx="8.5" cy="8.5" r="1.5"></circle>
                            <polyline points="21 15 16 10 5 21"></polyline>
                        </svg>
                        Поделиться изображением
                    </button>
                ` : ''}
                <button onclick="downloadCart()" style="display: flex; align-items: center; gap: 15px; padding: 15px; background: var(--pink-light); border: 1px solid var(--pink-medium); border-radius: 12px; color: var(--text-dark); font-weight: 600; cursor: pointer; font-size: 1rem; width: 100%;">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                        <polyline points="7 10 12 15 17 10"></polyline>
                        <line x1="12" y1="15" x2="12" y2="3"></line>
                    </svg>
                    Скачать PDF
                </button>
                <button onclick="copyToClipboard()" style="display: flex; align-items: center; gap: 15px; padding: 15px; background: var(--pink-light); border: 1px solid var(--pink-medium); border-radius: 12px; color: var(--text-dark); font-weight: 600; cursor: pointer; font-size: 1rem; width: 100%;">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                    </svg>
                    Копировать текст
                </button>
                <button onclick="closeShareModal()" style="padding: 12px; background: var(--gray-light); border: none; border-radius: 12px; color: var(--text-dark); font-weight: 600; cursor: pointer; margin-top: 10px;">Закрыть</button>
            </div>
        </div>
    `;
    
    document.body.appendChild(modal);
    
    // Сохраняем данные для шаринга
    window.shareCartData = cartData;
    window.sharePDFBlob = pdfBlob;
    window.shareImageBlob = imageBlob;
    window.shareCustomerName = customerName;
    
    // Закрытие по клику вне модального окна
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            closeShareModal();
        }
    });
}

// Поделиться PDF файлом
async function sharePDFFile() {
    if (window.sharePDFBlob && navigator.share) {
        try {
            const file = new File([window.sharePDFBlob], `заказ_${window.shareCustomerName}_${Date.now()}.pdf`, { type: 'application/pdf' });
            
            if (navigator.canShare && navigator.canShare({ files: [file] })) {
                await navigator.share({
                    title: 'Заказ',
                    files: [file]
                });
                closeShareModal();
            } else {
                // Если не поддерживается, скачиваем
                downloadCart();
                closeShareModal();
            }
        } catch (error) {
            if (error.name !== 'AbortError') {
                console.error('Ошибка шаринга PDF:', error);
                downloadCart();
            }
            closeShareModal();
        }
    } else {
        downloadCart();
        closeShareModal();
    }
}

// Поделиться изображением
async function shareImageFile() {
    if (window.shareImageBlob && navigator.share) {
        try {
            const file = new File([window.shareImageBlob], 'cart.png', { type: 'image/png' });
            
            if (navigator.canShare && navigator.canShare({ files: [file] })) {
                await navigator.share({
                    title: 'Заказ',
                    files: [file]
                });
                closeShareModal();
            }
        } catch (error) {
            if (error.name !== 'AbortError') {
                console.error('Ошибка шаринга изображения:', error);
            }
            closeShareModal();
        }
    }
}

function closeShareModal() {
    const modal = document.getElementById('share-modal');
    if (modal) {
        modal.remove();
    }
}

function copyToClipboard() {
    if (window.shareCartData) {
        navigator.clipboard.writeText(window.shareCartData).then(() => {
            alert('Текст заказа скопирован в буфер обмена!');
            closeShareModal();
        }).catch(err => {
            console.error('Ошибка копирования:', err);
            alert('Не удалось скопировать текст');
        });
    }
}

// Генерация текста корзины
function generateCartText(customerName) {
    const cartArray = Object.keys(cart).map(id => {
        const product = products.find(p => p.id === parseInt(id));
        return { product, quantity: cart[id] };
    }).filter(item => item.product);
    
    let text = `Заказ от ${customerName}\n`;
    text += `Дата: ${new Date().toLocaleString('ru-RU')}\n\n`;
    
    cartArray.forEach(({ product, quantity }) => {
        const priceInfo = getProductPrice(product);
        const itemPrice = priceInfo.hasConditions ? priceInfo.rrc : priceInfo.current;
        text += `${product.name} (${product.volume}) - ${quantity} шт. × ${formatPrice(itemPrice)} = ${formatPrice(itemPrice * quantity)}\n`;
    });
    
    const total = cartArray.reduce((sum, { product, quantity }) => {
        const priceInfo = getProductPrice(product);
        const itemPrice = priceInfo.hasConditions ? priceInfo.rrc : priceInfo.current;
        return sum + itemPrice * quantity;
    }, 0);
    
    text += `\nИтого: ${formatPrice(total)}`;
    
    return text;
}

// Генерация PDF через html2canvas для поддержки кириллицы
async function generatePDF(customerName, download = false) {
    // Создаем временный контейнер для PDF
    const pdfContainer = document.createElement('div');
    pdfContainer.id = 'pdf-container';
    pdfContainer.style.cssText = `
        position: absolute;
        left: -9999px;
        width: 210mm;
        min-height: 297mm;
        background: linear-gradient(135deg, #FFFBFD 0%, #FFF5F9 100%);
        padding: 20mm;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif;
    `;
    
    const cartArray = Object.keys(cart).map(id => {
        const product = products.find(p => p.id === parseInt(id));
        return { product, quantity: cart[id] };
    }).filter(item => item.product);
    
    let totalRRC = 0;
    let totalCurrent = 0;
    
    cartArray.forEach(({ product, quantity }) => {
        const priceInfo = getProductPrice(product);
        const itemPrice = priceInfo.hasConditions ? priceInfo.rrc : priceInfo.current;
        totalRRC += priceInfo.rrc * quantity;
        totalCurrent += itemPrice * quantity;
    });
    
    // Создаем HTML содержимое
    let htmlContent = `
        <div style="background: white; border-radius: 16px; padding: 30px; box-shadow: 0 4px 12px rgba(255, 179, 209, 0.12); border: 1px solid #FFE8F0;">
            <h1 style="color: #FFB3D1; font-size: 28px; margin: 0 0 20px 0; font-weight: 500;">Заказ</h1>
            <div style="margin-bottom: 15px;">
                <div style="font-size: 18px; color: #4A4A4A; font-weight: 600; margin-bottom: 8px;">Клиент: ${customerName}</div>
                <div style="font-size: 14px; color: #B0B0B0;">Дата заказа: ${new Date().toLocaleString('ru-RU')}</div>
            </div>
            <hr style="border: none; border-top: 1px solid #FFE8F0; margin: 20px 0;">
            <div style="margin-bottom: 20px;">
    `;
    
    cartArray.forEach(({ product, quantity }) => {
        const priceInfo = getProductPrice(product);
        const itemPrice = priceInfo.hasConditions ? priceInfo.rrc : priceInfo.current;
        const itemTotal = itemPrice * quantity;
        
        htmlContent += `
            <div style="margin-bottom: 20px; padding-bottom: 15px; border-bottom: 1px solid #FFF5F9;">
                <div style="font-weight: 600; font-size: 16px; color: #4A4A4A; margin-bottom: 8px;">${product.name}</div>
                <div style="font-size: 12px; color: #B0B0B0; margin-bottom: 8px;">${product.volume} × ${quantity} шт.</div>
                <div style="font-size: 14px; color: #FFB3D1; font-weight: 600;">${formatPrice(itemTotal)}</div>
            </div>
        `;
    });
    
    htmlContent += `
            </div>
            <hr style="border: none; border-top: 1px solid #FFB6D9; margin: 20px 0;">
            <div style="text-align: right;">
                ${totalRRC !== totalCurrent ? `
                    <div style="font-size: 14px; color: #B0B0B0; margin-bottom: 10px; text-decoration: line-through;">РРЦ: ${formatPrice(totalRRC)}</div>
                ` : ''}
                <div style="font-size: 18px; color: #FFB3D1; font-weight: 600;">С учетом вашей персональной скидки: ${formatPrice(totalCurrent)}</div>
            </div>
        </div>
    `;
    
    pdfContainer.innerHTML = htmlContent;
    document.body.appendChild(pdfContainer);
    
    try {
        // Генерируем изображение через html2canvas
        const canvas = await html2canvas(pdfContainer, {
            scale: 2,
            backgroundColor: null,
            useCORS: true,
            logging: false
        });
        
        const imgData = canvas.toDataURL('image/png');
        
        // Создаем PDF из изображения
        const { jsPDF } = window.jspdf;
        const pdf = new jsPDF({
            orientation: 'portrait',
            unit: 'mm',
            format: 'a4'
        });
        
        const imgWidth = 210; // A4 width in mm
        const imgHeight = (canvas.height * imgWidth) / canvas.width;
        
        // Добавляем страницы если нужно
        let heightLeft = imgHeight;
        let position = 0;
        
        pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
        heightLeft -= 297; // A4 height in mm
        
        while (heightLeft > 0) {
            position = heightLeft - imgHeight;
            pdf.addPage();
            pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
            heightLeft -= 297;
        }
        
        // Удаляем временный контейнер
        document.body.removeChild(pdfContainer);
        
        if (download) {
            pdf.save(`заказ_${customerName}_${Date.now()}.pdf`);
        } else {
            return pdf.output('blob');
        }
    } catch (error) {
        console.error('Ошибка генерации PDF:', error);
        document.body.removeChild(pdfContainer);
        throw error;
    }
}

// Генерация изображения для шаринга
async function generateImageBlob(customerName) {
    // Создаем временный элемент для рендеринга
    const canvas = document.createElement('canvas');
    canvas.width = 800;
    canvas.height = 1200;
    const ctx = canvas.getContext('2d');
    
    // Фон
    ctx.fillStyle = '#FFFBFD';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // Белый блок
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#FFE8F0';
    ctx.lineWidth = 1;
    roundRect(ctx, 40, 40, canvas.width - 80, canvas.height - 80, 20);
    ctx.fill();
    ctx.stroke();
    
    let y = 100;
    
    // Заголовок
    ctx.fillStyle = '#FFB3D1';
    ctx.font = '500 36px Arial';
    ctx.textAlign = 'left';
    ctx.fillText('Заказ', 80, y);
    
    y += 60;
    
    // Имя
    ctx.fillStyle = '#4A4A4A';
    ctx.font = '600 24px Arial';
    ctx.fillText(`Клиент: ${customerName}`, 80, y);
    
    y += 40;
    
    // Дата
    ctx.fillStyle = '#B0B0B0';
    ctx.font = '18px Arial';
    ctx.fillText(`Дата заказа: ${new Date().toLocaleString('ru-RU')}`, 80, y);
    
    y += 60;
    
    // Линия
    ctx.strokeStyle = '#FFE8F0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(80, y);
    ctx.lineTo(canvas.width - 80, y);
    ctx.stroke();
    
    y += 40;
    
    // Товары
    const cartArray = Object.keys(cart).map(id => {
        const product = products.find(p => p.id === parseInt(id));
        return { product, quantity: cart[id] };
    }).filter(item => item.product);
    
    ctx.font = '16px Arial';
    let totalCurrent = 0;
    
    cartArray.forEach(({ product, quantity }) => {
        if (y > canvas.height - 150) return;
        
        const priceInfo = getProductPrice(product);
        const itemPrice = priceInfo.hasConditions ? priceInfo.rrc : priceInfo.current;
        const itemTotal = itemPrice * quantity;
        totalCurrent += itemTotal;
        
        // Название
        ctx.fillStyle = '#4A4A4A';
        ctx.font = '600 18px Arial';
        const nameLines = wrapText(ctx, product.name, canvas.width - 160, 80);
        nameLines.forEach(line => {
            ctx.fillText(line, 80, y);
            y += 28;
        });
        
        // Объем и количество
        ctx.fillStyle = '#B0B0B0';
        ctx.font = '14px Arial';
        ctx.fillText(`${product.volume} × ${quantity} шт.`, 80, y);
        y += 25;
        
        // Цена
        ctx.fillStyle = '#FFB3D1';
        ctx.font = '600 16px Arial';
        ctx.fillText(formatPrice(itemTotal), 80, y);
        y += 35;
    });
    
    y = canvas.height - 100;
    
    // Итог
    ctx.strokeStyle = '#FFB6D9';
    ctx.beginPath();
    ctx.moveTo(80, y);
    ctx.lineTo(canvas.width - 80, y);
    ctx.stroke();
    
    y += 40;
    
    ctx.fillStyle = '#FFB3D1';
    ctx.font = '600 20px Arial';
    ctx.textAlign = 'right';
    ctx.fillText(`С учетом вашей персональной скидки: ${formatPrice(totalCurrent)}`, canvas.width - 80, y);
    
    return new Promise(resolve => {
        canvas.toBlob(resolve, 'image/png');
    });
}

// Вспомогательные функции
function roundRect(ctx, x, y, width, height, radius) {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + width - radius, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
    ctx.lineTo(x + width, y + height - radius);
    ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    ctx.lineTo(x + radius, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
}

function wrapText(ctx, text, maxWidth, x) {
    const words = text.split(' ');
    const lines = [];
    let currentLine = words[0];
    
    for (let i = 1; i < words.length; i++) {
        const word = words[i];
        const width = ctx.measureText(currentLine + ' ' + word).width;
        if (width < maxWidth) {
            currentLine += ' ' + word;
        } else {
            lines.push(currentLine);
            currentLine = word;
        }
    }
    lines.push(currentLine);
    return lines;
}

// Инициализация
loadProducts();
