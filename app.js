const csvFile = "BasketWise_Canada_validated.csv";

let allProducts = [];

const searchInput = document.getElementById("productSearch");
const searchButton = document.getElementById("searchButton");
const categoryFilter = document.getElementById("categoryFilter");
const provinceFilter = document.getElementById("provinceFilter");
const monthFilter = document.getElementById("monthFilter");
const productTable = document.getElementById("productTable");
const dataStatus = document.getElementById("dataStatus");

// Assign each product to a category
function getCategory(product) {

    const name = product.toLowerCase();

    if (
        name.startsWith("deodorant") ||
        name.startsWith("toothpaste") ||
        name.startsWith("shampoo")
    ) {
        return "Personal Care";
    }

    if (name.startsWith("laundry detergent")) {
        return "Household";
    }

    return "Groceries";
}

// Sort dates correctly
function dateValue(date) {

    const parts = date.split("-");
    const months = [
        "Jan", "Feb", "Mar", "Apr",
        "May", "Jun", "Jul", "Aug",
        "Sep", "Oct", "Nov", "Dec"
    ];

    const year = 2000 + Number(parts[1]);
    const month = months.indexOf(parts[0]);

    return new Date(year, month, 1).getTime();
}

// Format month for dropdown
function formatMonth(date) {

    const parts = date.split("-");
    const months = [
        "January", "February", "March",
        "April", "May", "June",
        "July", "August", "September",
        "October", "November", "December"
    ];

    return months[[
        "Jan", "Feb", "Mar", "Apr",
        "May", "Jun", "Jul", "Aug",
        "Sep", "Oct", "Nov", "Dec"
    ].indexOf(parts[0])] + " 20" + parts[1];
}

// Escape text before displaying CSV values
function escapeHTML(value) {

    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

// Load CSV database
Papa.parse(csvFile, {

    download: true,
    header: true,
    skipEmptyLines: true,

    complete: function(results) {

        allProducts = results.data.filter(row =>
            row.Products && row.GEO && row.REF_DATE
        );

        if (allProducts.length === 0) {
            dataStatus.textContent =
                "No product records were found. Please check your CSV file.";
            return;
        }

        // Load geographic areas
        const locations = [
            ...new Set(allProducts.map(row => row.GEO))
        ].sort();

        provinceFilter.innerHTML = "";

        locations.forEach(location => {

            const option = document.createElement("option");

            option.value = location;
            option.textContent = location;

            provinceFilter.appendChild(option);

        });

        provinceFilter.value = "Canada";

        // Load available months
        const dates = [
            ...new Set(allProducts.map(row => row.REF_DATE))
        ].sort((a, b) => dateValue(b) - dateValue(a));

        monthFilter.innerHTML = "";

        dates.forEach(date => {

            const option = document.createElement("option");

            option.value = date;
            option.textContent = formatMonth(date);

            monthFilter.appendChild(option);

        });

        monthFilter.value = dates[0];

        dataStatus.textContent =
            "Database loaded successfully: " +
            allProducts.length.toLocaleString() +
            " records.";

        renderProducts();
        populateTrendProducts();
        populateComparisonFilters();
    },

    error: function(error) {

        dataStatus.textContent =
            "Unable to load the database. Please check your CSV file.";

        console.error(error);
    }
});

// Display filtered products
function renderProducts() {

    if (allProducts.length === 0) return;

    const search = searchInput.value.toLowerCase().trim();
    const category = categoryFilter.value;
    const location = provinceFilter.value;
    const month = monthFilter.value;

    const filtered = allProducts.filter(row => {

        const matchesSearch =
            row.Products.toLowerCase().includes(search);

        const matchesCategory =
            category === "All" ||
            getCategory(row.Products) === category;

        const matchesLocation = row.GEO === location;
        const matchesMonth = row.REF_DATE === month;

        return (
            matchesSearch &&
            matchesCategory &&
            matchesLocation &&
            matchesMonth
        );
    });

    const displayProducts = filtered;

    if (displayProducts.length === 0) {

        productTable.innerHTML =
            '<tr><td colspan="5">No matching products found.</td></tr>';

        dataStatus.textContent = "No matching records.";

        return;
    }

    productTable.innerHTML = displayProducts.map(row => {

        const available =
            row.PRICE_STATUS === "Available" &&
            row.VALUE !== "" &&
            Number.isFinite(Number(row.VALUE));

        const price = available
            ? "$" + Number(row.VALUE).toFixed(2)
            : "Not Available";

        const unit = row.Products.includes(",")
            ? row.Products.substring(
                row.Products.indexOf(",") + 1
            ).trim()
            : "Unit";

        return `
            <tr>
                <td>${escapeHTML(row.Products)}</td>
                <td>${getCategory(row.Products)}</td>
                <td>${price}</td>
                <td>${escapeHTML(unit)}</td>
                <td>${available ? "Available" : "Not Available"}</td>
            </tr>
        `;

    }).join("");

    dataStatus.textContent =
        "Showing " + displayProducts.length +
        " of " + filtered.length + " matching products.";
}

// Update results when filters change
searchInput.addEventListener("input", renderProducts);
categoryFilter.addEventListener("change", renderProducts);
provinceFilter.addEventListener("change", renderProducts);
monthFilter.addEventListener("change", renderProducts);

// Search button scrolls to product results
searchButton.addEventListener("click", function() {

    document.getElementById("products").scrollIntoView({
        behavior: "smooth"
    });

    renderProducts();
});

// Monthly historical price chart

let priceTrendChart = null;

const trendProductFilter =
    document.getElementById("trendProductFilter");

function populateTrendProducts() {
    const products = [
        ...new Set(allProducts.map(row => row.Products))
    ].sort();

    trendProductFilter.innerHTML =
        '<option value="">Select a product</option>';

    products.forEach(product => {
        const option = document.createElement("option");

        option.value = product;
        option.textContent = product;

        trendProductFilter.appendChild(option);
    });

    // Automatically select the first product
    if (products.length > 0) {
        trendProductFilter.value = products[0];
        renderTrendChart();
    }
}



function populateComparisonFilters() {

    const product1 = document.getElementById("compareProduct1");
    const product2 = document.getElementById("compareProduct2");
    const product3 = document.getElementById("compareProduct3");
    const geoSelect = document.getElementById("compareGeo");

    if (!product1 || !product2 || !product3 || !geoSelect) {
        console.error("Price comparison dropdowns not found.");
        return;
    }

    // Get unique product names
    const products = [...new Set(
        allProducts
            .map(row => row.Products)
            .filter(Boolean)
    )].sort();

    // Get unique geographical areas
    const locations = [...new Set(
        allProducts
            .map(row => row.GEO)
            .filter(Boolean)
    )].sort();

    // Populate product dropdowns
    [product1, product2, product3].forEach(select => {

        select.innerHTML = '<option value="">Select a product</option>';

        products.forEach(product => {
            const option = document.createElement("option");
            option.value = product;
            option.textContent = product;
            select.appendChild(option);
        });

    });

    // Populate geographical dropdown
    geoSelect.innerHTML = '<option value="">Select a location</option>';

    locations.forEach(location => {
        const option = document.createElement("option");
        option.value = location;
        option.textContent = location;
        geoSelect.appendChild(option);
    });

    console.log("Comparison products loaded:", products.length);
    console.log("Comparison locations loaded:", locations.length);
}

function renderTrendChart() {
    if (!trendProductFilter || !trendProductFilter.value) {
        return;
    }

    const selectedProduct = trendProductFilter.value;
    const selectedLocation = provinceFilter.value;

    // Find historical records for the selected product and location
    const historicalData = allProducts
        .filter(row =>
            row.Products === selectedProduct &&
            row.GEO === selectedLocation
        )
        .sort((a, b) => dateValue(a.REF_DATE) - dateValue(b.REF_DATE));

    const labels = historicalData.map(row =>
        formatMonth(row.REF_DATE)
    );

    const prices = historicalData.map(row => {
        const available =
            row.PRICE_STATUS === "Available" &&
            row.VALUE !== "" &&
            Number.isFinite(Number(row.VALUE));

        return available ? Number(row.VALUE) : null;
    });

    const chartCanvas =
        document.getElementById("priceTrendChart");

    if (priceTrendChart) {
        priceTrendChart.destroy();
    }

    priceTrendChart = new Chart(chartCanvas, {
        type: "line",

        data: {
            labels: labels,

            datasets: [{
                label: selectedProduct + " Average Price",
                data: prices,
                borderColor: "#176b43",
                backgroundColor: "rgba(23, 107, 67, 0.12)",
                borderWidth: 2,
                pointRadius: 2,
                tension: 0.25,
                fill: true,
                spanGaps: false
            }]
        },

        options: {
            responsive: true,
            maintainAspectRatio: false,

            plugins: {
                legend: {
                    display: true
                },

                tooltip: {
                    callbacks: {
                        label: function(context) {
                            if (context.parsed.y === null) {
                                return "Price not available";
                            }

                            return "Average price: $" +
                                context.parsed.y.toFixed(2);
                        }
                    }
                }
            },

            scales: {
                y: {
                    beginAtZero: false,

                    ticks: {
                        callback: function(value) {
                            return "$" + value.toFixed(2);
                        }
                    },

                    title: {
                        display: true,
                        text: "Average Price (CAD)"
                    }
                },

                x: {
                    title: {
                        display: true,
                        text: "Month"
                    },

                    ticks: {
                        maxTicksLimit: 12
                    }
                }
            }
        }
    });
}

// Update chart when product or province changes
trendProductFilter.addEventListener(
    "change",
    renderTrendChart
);

provinceFilter.addEventListener(
    "change",
    renderTrendChart
);
