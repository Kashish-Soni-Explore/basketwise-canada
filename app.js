const csvFile = "BasketWise_Canada_validated.csv";

let allProducts = [];

let historyChartInstance = null;

let rankingChartInstance = null;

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
        populateInsightFilters();
        populateHistoryFilters();
        populateRankingFilters();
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


function populateInsightFilters() {
    const productSelect = document.getElementById("insightProduct");
    const geoSelect = document.getElementById("insightGeo");

    if (!productSelect || !geoSelect) return;

    // Populate product dropdown
    const products = [...new Set(
        allProducts
            .map(row => row.Products)
            .filter(product => product && product.trim() !== "")
    )].sort((a, b) => a.localeCompare(b));

    productSelect.innerHTML = '<option value="">Select a product</option>';

    products.forEach(product => {
        const option = document.createElement("option");
        option.value = product;
        option.textContent = product;
        productSelect.appendChild(option);
    });

    // Populate location dropdown
    const locations = [...new Set(
        allProducts
            .map(row => row.GEO)
            .filter(location => location && location.trim() !== "")
    )].sort((a, b) => a.localeCompare(b));

    geoSelect.innerHTML = '<option value="">Select a location</option>';

    locations.forEach(location => {
        const option = document.createElement("option");
        option.value = location;
        option.textContent = location;
        geoSelect.appendChild(option);
    });
}



function populateHistoryFilters() {
    const productSelect = document.getElementById("historyProduct");
    const geoSelect = document.getElementById("historyGeo");

    if (!productSelect || !geoSelect) return;

    const products = [...new Set(
        allProducts
            .map(row => row.Products)
            .filter(product => product && product.trim() !== "")
    )].sort((a, b) => a.localeCompare(b));

    productSelect.innerHTML = '<option value="">Select a product</option>';

    products.forEach(product => {
        const option = document.createElement("option");
        option.value = product;
        option.textContent = product;
        productSelect.appendChild(option);
    });

    const locations = [...new Set(
        allProducts
            .map(row => row.GEO)
            .filter(location => location && location.trim() !== "")
    )].sort((a, b) => a.localeCompare(b));

    geoSelect.innerHTML = '<option value="">Select a location</option>';

    locations.forEach(location => {
        const option = document.createElement("option");
        option.value = location;
        option.textContent = location;
        geoSelect.appendChild(option);
    });
}



function populateRankingFilters() {
    const productSelect = document.getElementById("rankingProduct");
    const monthSelect = document.getElementById("rankingMonth");

    if (!productSelect || !monthSelect) return;

    // Populate products
    const products = [...new Set(
        allProducts
            .map(row => row.Products)
            .filter(product => product && product.trim() !== "")
    )].sort((a, b) => a.localeCompare(b));

    productSelect.innerHTML =
        '<option value="">Select a product</option>';

    products.forEach(product => {
        const option = document.createElement("option");
        option.value = product;
        option.textContent = product;
        productSelect.appendChild(option);
    });

    // Populate available months
    const months = [...new Set(
        allProducts
            .map(row => row.REF_DATE)
            .filter(month => month && month.trim() !== "")
    )];

    months.sort((a, b) => dateValue(a) - dateValue(b));

    monthSelect.innerHTML =
        '<option value="">Select a month</option>';

    months.forEach(month => {
        const option = document.createElement("option");
        option.value = month;
        option.textContent = formatMonth(month);
        monthSelect.appendChild(option);
    });
}



function renderRegionalRankings() {
    const product = document.getElementById("rankingProduct").value;
    const month = document.getElementById("rankingMonth").value;

    const status = document.getElementById("rankingStatus");
    const lowestOutput = document.getElementById("rankingLowest");
    const highestOutput = document.getElementById("rankingHighest");
    const countOutput = document.getElementById("rankingCount");
    const tableBody = document.getElementById("rankingTableBody");

    const currency = value => new Intl.NumberFormat("en-CA", {
        style: "currency",
        currency: "CAD"
    }).format(value);

    if (!product || !month) {
        status.textContent = "Please select both a product and a month.";
        return;
    }

    // Find matching product and month across all locations
    const matchingRows = allProducts.filter(row =>
        row.Products === product &&
        row.REF_DATE === month
    );

    // Keep only valid available prices
    const availableRows = matchingRows.filter(row => {
        const priceStatus = String(row.PRICE_STATUS || "")
            .trim()
            .toLowerCase();

        const rawValue = String(row.VALUE ?? "").trim();
        const price = Number(rawValue);

        return priceStatus === "available" &&
            rawValue !== "" &&
            Number.isFinite(price) &&
            row.GEO &&
            row.GEO.trim() !== "";
    });

    // Sort from lowest price to highest price
    availableRows.sort((a, b) =>
        Number(a.VALUE) - Number(b.VALUE)
    );

    // Handle no available prices
    if (availableRows.length === 0) {
        lowestOutput.textContent = "Not Available";
        highestOutput.textContent = "Not Available";
        countOutput.textContent = "0";

        tableBody.innerHTML = `
            <tr>
                <td colspan="3">No available prices found for this selection.</td>
            </tr>
        `;

        status.textContent = "No available regional prices found.";
        return;
    }

    // Identify lowest and highest locations
    const lowest = availableRows[0];
    const highest = availableRows[availableRows.length - 1];

    lowestOutput.textContent =
        `${lowest.GEO} – ${currency(Number(lowest.VALUE))}`;

    highestOutput.textContent =
        `${highest.GEO} – ${currency(Number(highest.VALUE))}`;

    countOutput.textContent =
        availableRows.length.toLocaleString("en-CA");

    // Build ranking table
    tableBody.innerHTML = "";

    availableRows.forEach((row, index) => {
        const tableRow = document.createElement("tr");

        const rankCell = document.createElement("td");
        rankCell.textContent = index + 1;

        const locationCell = document.createElement("td");
        locationCell.textContent = row.GEO;

        const priceCell = document.createElement("td");
        priceCell.textContent = currency(Number(row.VALUE));

        tableRow.appendChild(rankCell);
        tableRow.appendChild(locationCell);
        tableRow.appendChild(priceCell);

        tableBody.appendChild(tableRow);
    });


    // Create the regional ranking chart
    const rankingCanvas = document.getElementById("rankingChart");

    if (rankingChartInstance) {
        rankingChartInstance.destroy();
    }

    rankingChartInstance = new Chart(rankingCanvas, {
        type: "bar",
        data: {
            labels: availableRows.map(row => row.GEO),
            datasets: [{
                label: "Average Price (CAD)",
                data: availableRows.map(row => Number(row.VALUE))
            }]
        },
        options: {
            indexAxis: "y",
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                },
                title: {
                    display: true,
                    text: "Regional Price Ranking"
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            return currency(context.parsed.x);
                        }
                    }
                }
            },
            scales: {
                x: {
                    beginAtZero: true,
                    ticks: {
                        callback: function(value) {
                            return "$" + value;
                        }
                    }
                }
            }
        }
    });
    
    status.textContent =
        `Regional rankings completed for ${product} in ${formatMonth(month)}.`;
}





function renderHistoricalAnalysis() {
    const product = document.getElementById("historyProduct").value;
    const geo = document.getElementById("historyGeo").value;

    const status = document.getElementById("historyStatus");
    const lowestOutput = document.getElementById("historyLowest");
    const highestOutput = document.getElementById("historyHighest");
    const averageOutput = document.getElementById("historyAverage");
    const countOutput = document.getElementById("historyCount");
    const explanation = document.getElementById("historyExplanation");

    const currency = value => new Intl.NumberFormat("en-CA", {
        style: "currency",
        currency: "CAD"
    }).format(value);

    function clearHistoryChart() {
        if (historyChartInstance) {
            historyChartInstance.destroy();
            historyChartInstance = null;
        }
    }

    if (!product || !geo) {
        status.textContent = "Please select both a product and a location.";
        return;
    }

    const matchingRows = allProducts.filter(row =>
        row.Products === product &&
        row.GEO === geo &&
        Number.isFinite(dateValue(row.REF_DATE))
    );

    matchingRows.sort((a, b) =>
        dateValue(a.REF_DATE) - dateValue(b.REF_DATE)
    );

    const availableRows = matchingRows.filter(row => {
        const priceStatus = String(row.PRICE_STATUS || "")
            .trim()
            .toLowerCase();

        const rawValue = String(row.VALUE ?? "").trim();
        const price = Number(rawValue);

        return priceStatus === "available" &&
            rawValue !== "" &&
            Number.isFinite(price);
    });

    if (availableRows.length === 0) {
        lowestOutput.textContent = "Not Available";
        highestOutput.textContent = "Not Available";
        averageOutput.textContent = "Not Available";
        countOutput.textContent = "0";
        explanation.textContent = "No available historical price observations were found for this selection.";

        status.textContent = "No available historical prices found.";
        clearHistoryChart();
        return;
    }

    const prices = availableRows.map(row => Number(row.VALUE));

    const lowestPrice = Math.min(...prices);
    const highestPrice = Math.max(...prices);
    const averagePrice = prices.reduce((total, price) => total + price, 0) / prices.length;

    const lowestRow = availableRows.find(row => Number(row.VALUE) === lowestPrice);
    const highestRow = availableRows.find(row => Number(row.VALUE) === highestPrice);

    lowestOutput.textContent = currency(lowestPrice);
    highestOutput.textContent = currency(highestPrice);
    averageOutput.textContent = currency(averagePrice);
    countOutput.textContent = prices.length.toLocaleString("en-CA");

    explanation.textContent =
        `The lowest recorded price was ${currency(lowestPrice)} in ${formatMonth(lowestRow.REF_DATE)}. ` +
        `The highest recorded price was ${currency(highestPrice)} in ${formatMonth(highestRow.REF_DATE)}. ` +
        `The average is calculated using ${prices.length} available price observations.`;

    status.textContent =
        `Historical analysis completed for ${product} in ${geo}.`;

    const labels = matchingRows.map(row => formatMonth(row.REF_DATE));

    const chartPrices = matchingRows.map(row => {
        const priceStatus = String(row.PRICE_STATUS || "")
            .trim()
            .toLowerCase();

        const rawValue = String(row.VALUE ?? "").trim();
        const price = Number(rawValue);

        if (
            priceStatus === "available" &&
            rawValue !== "" &&
            Number.isFinite(price)
        ) {
            return price;
        }

        return null;
    });

    clearHistoryChart();

    const canvas = document.getElementById("historyChart");

    historyChartInstance = new Chart(canvas, {
        type: "line",

        data: {
            labels: labels,

            datasets: [{
                label: `${product} average price (CAD)`,
                data: chartPrices,
                borderWidth: 2,
                tension: 0.25,
                pointRadius: 2,
                pointHoverRadius: 5,
                spanGaps: false
            }]
        },

        options: {
            responsive: true,
            maintainAspectRatio: false,

            interaction: {
                intersect: false,
                mode: "index"
            },

            plugins: {
                legend: {
                    display: true
                },

                tooltip: {
                    callbacks: {
                        label: function(context) {
                            if (context.parsed.y === null) {
                                return "Not Available";
                            }

                            return `Price: ${currency(context.parsed.y)}`;
                        }
                    }
                }
            },

            scales: {
                y: {
                    beginAtZero: false,

                    ticks: {
                        callback: function(value) {
                            return currency(value);
                        }
                    }
                },

                x: {
                    ticks: {
                        maxTicksLimit: 12
                    }
                }
            }
        }
    });
}



function renderPriceInsights() {
    const product = document.getElementById("insightProduct").value;
    const geo = document.getElementById("insightGeo").value;

    const status = document.getElementById("insightStatus");
    const latestOutput = document.getElementById("insightLatestPrice");
    const previousOutput = document.getElementById("insightPreviousPrice");
    const dollarOutput = document.getElementById("insightDollarChange");
    const percentageOutput = document.getElementById("insightPercentageChange");
    const explanation = document.getElementById("insightExplanation");

    // Check that both selections have been made
    if (!product || !geo) {
        status.textContent = "Please select both a product and a location.";
        return;
    }

    const currency = new Intl.NumberFormat("en-CA", {
        style: "currency",
        currency: "CAD"
    });

    // Find available historical prices for the selected product and location
    const availableRows = allProducts
        .filter(row =>
            row.Products === product &&
            row.GEO === geo &&
            String(row.PRICE_STATUS).trim().toLowerCase() === "available" &&
            String(row.VALUE).trim() !== "" &&
            Number.isFinite(Number(row.VALUE)) &&
            Number.isFinite(dateValue(row.REF_DATE))
        )
        .sort((a, b) =>
            dateValue(a.REF_DATE) - dateValue(b.REF_DATE)
        );

    // No available prices
    if (availableRows.length === 0) {
        latestOutput.textContent = "Not Available";
        previousOutput.textContent = "Not Available";
        dollarOutput.textContent = "Not Available";
        percentageOutput.textContent = "Not Available";

        status.textContent = "No available price observations were found.";
        explanation.textContent =
            "There are no recorded available prices for this product and location.";
        return;
    }

    // Most recent available observation
    const latest = availableRows[availableRows.length - 1];
    const latestPrice = Number(latest.VALUE);

    latestOutput.textContent =
        `${currency.format(latestPrice)} (${formatMonth(latest.REF_DATE)})`;

    // Only one available observation
    if (availableRows.length < 2) {
        previousOutput.textContent = "Not Available";
        dollarOutput.textContent = "Not Available";
        percentageOutput.textContent = "Not Available";

        status.textContent = "Only one available price observation was found.";
        explanation.textContent =
            `The latest available price is from ${formatMonth(latest.REF_DATE)}. ` +
            "There is not enough available history to calculate a price change.";

        return;
    }

    // Previous available observation
    const previous = availableRows[availableRows.length - 2];
    const previousPrice = Number(previous.VALUE);

    previousOutput.textContent =
        `${currency.format(previousPrice)} (${formatMonth(previous.REF_DATE)})`;

    // Calculate dollar change
    const dollarChange = latestPrice - previousPrice;

    dollarOutput.textContent =
        `${dollarChange > 0 ? "+" : ""}${currency.format(dollarChange)}`;

    // Calculate percentage change, unless previous price is zero
    if (previousPrice !== 0) {
        const percentageChange = (dollarChange / previousPrice) * 100;

        percentageOutput.textContent =
            `${percentageChange > 0 ? "+" : ""}${percentageChange.toFixed(2)}%`;
    } else {
        percentageOutput.textContent = "Not Available";
    }

    // Explain the result
    let direction;

    if (dollarChange > 0) {
        direction = "increased";
    } else if (dollarChange < 0) {
        direction = "decreased";
    } else {
        direction = "did not change";
    }

    status.textContent = "Price insights calculated successfully.";

    explanation.textContent =
        `The recorded price ${direction} between ` +
        `${formatMonth(previous.REF_DATE)} and ${formatMonth(latest.REF_DATE)}. ` +
        "The calculation uses the two most recent available observations. " +
        "These observations may not be consecutive months.";
}


function renderPriceComparison() {

    const product1 = document.getElementById("compareProduct1").value;
    const product2 = document.getElementById("compareProduct2").value;
    const product3 = document.getElementById("compareProduct3").value;
    const geo = document.getElementById("compareGeo").value;

    const status = document.getElementById("compareStatus");
    const summary = document.getElementById("compareSummary");
    const tableContainer = document.getElementById("compareTableContainer");

    const selectedProducts = [...new Set(
        [product1, product2, product3].filter(Boolean)
    )];

    if (selectedProducts.length < 2) {
        status.textContent = "Please select at least two different products.";
        return;
    }

    if (!geo) {
        status.textContent = "Please select a location.";
        return;
    }

    // Convert Statistics Canada month values into dates
    function parseComparisonMonth(value) {

        const text = String(value || "").trim();

        let match = text.match(/^(\d{4})[-/](\d{1,2})/);

        if (match) {
            return new Date(
                Number(match[1]),
                Number(match[2]) - 1,
                1
            );
        }

        match = text.match(/^([A-Za-z]{3})[-\s/](\d{2,4})$/);

        if (match) {
            let year = Number(match[2]);

            if (year < 100) {
                year += 2000;
            }

            return new Date(
                Date.parse(match[1] + " 1, " + year)
            );
        }

        const fallback = new Date(text);

        return isNaN(fallback) ? null : fallback;
    }

    const monthKey = date => {
        return date.getFullYear() + "-" +
            String(date.getMonth() + 1).padStart(2, "0");
    };

    const monthLabel = date => {
        return date.toLocaleDateString("en-CA", {
            month: "short",
            year: "numeric"
        });
    };

    const productData = {};
    const allMonths = new Set();

    selectedProducts.forEach(product => {

        const rows = allProducts
            .filter(row =>
                row.Products === product &&
                row.GEO === geo
            )
            .map(row => ({
                row,
                date: parseComparisonMonth(row.REF_DATE)
            }))
            .filter(item => item.date !== null)
            .sort((a, b) => a.date - b.date);

        productData[product] = rows;

        rows.forEach(item => {
            allMonths.add(monthKey(item.date));
        });

    });

    const months = [...allMonths].sort();

    if (months.length === 0) {
        status.textContent = "No historical records found.";
        return;
    }

    const labels = months.map(key => {
        const [year, month] = key.split("-").map(Number);
        return monthLabel(new Date(year, month - 1, 1));
    });

    // Prepare historical chart datasets
    const colors = [
        "#2563eb",
        "#16a34a",
        "#ea580c"
    ];

    const datasets = selectedProducts.map((product, index) => {

        const priceMap = new Map();

        productData[product].forEach(item => {

            const row = item.row;

            const available =
                row.PRICE_STATUS === "Available" &&
                row.VALUE !== "" &&
                row.VALUE !== null &&
                Number.isFinite(Number(row.VALUE));

            priceMap.set(
                monthKey(item.date),
                available ? Number(row.VALUE) : null
            );

        });

        return {
            label: product,
            data: months.map(month =>
                priceMap.has(month) ? priceMap.get(month) : null
            ),
            borderColor: colors[index],
            backgroundColor: colors[index],
            borderWidth: 2,
            tension: 0.25,
            spanGaps: false
        };

    });

    // Create or update the comparison chart
    const canvas = document.getElementById("priceComparisonChart");

    if (typeof Chart === "undefined") {
        status.textContent = "Chart.js could not be loaded.";
        return;
    }

    if (window.priceComparisonChartInstance) {
        window.priceComparisonChartInstance.destroy();
    }

    window.priceComparisonChartInstance = new Chart(canvas, {
        type: "line",

        data: {
            labels: labels,
            datasets: datasets
        },

        options: {
            responsive: true,
            maintainAspectRatio: false,

            interaction: {
                mode: "index",
                intersect: false
            },

            plugins: {
                legend: {
                    display: true,
                    position: "top"
                },

                title: {
                    display: true,
                    text: "Historical Product Price Comparison"
                }
            },

            scales: {
                y: {
                    beginAtZero: false,
                    title: {
                        display: true,
                        text: "Price (CAD)"
                    }
                },

                x: {
                    title: {
                        display: true,
                        text: "Month"
                    }
                }
            }
        }
    });


    // Build price comparison and change calculations

    const money = value => {
        return Number(value).toLocaleString("en-CA", {
            style: "currency",
            currency: "CAD"
        });
    };

    let tableHTML = `
        <h3>Price Comparison & Change History</h3>

        <div class="comparison-table-wrapper">
        <table>
            <thead>
                <tr>
                    <th>Product</th>
                    <th>Previous Month</th>
                    <th>Previous Price</th>
                    <th>Latest Month</th>
                    <th>Latest Price</th>
                    <th>Dollar Change</th>
                    <th>Percentage Change</th>
                </tr>
            </thead>
            <tbody>
    `;

    selectedProducts.forEach(product => {

        const availableRows = productData[product].filter(item =>
            item.row.PRICE_STATUS === "Available" &&
            item.row.VALUE !== "" &&
            item.row.VALUE !== null &&
            Number.isFinite(Number(item.row.VALUE))
        );

        const latest = availableRows[availableRows.length - 1];

        const previous = availableRows.length >= 2
            ? availableRows[availableRows.length - 2]
            : null;

        let dollarChange = null;
        let percentageChange = null;
        let changeLabel = "Not Available";

        if (latest && previous) {

            const latestPrice = Number(latest.row.VALUE);
            const previousPrice = Number(previous.row.VALUE);

            dollarChange = latestPrice - previousPrice;

            if (previousPrice !== 0) {
                percentageChange =
                    (dollarChange / previousPrice) * 100;
            }

            if (dollarChange > 0) {
                changeLabel = "Price Increased";
            } else if (dollarChange < 0) {
                changeLabel = "Price Decreased";
            } else {
                changeLabel = "No Change";
            }
        }

        const changeColor =
            dollarChange === null ? "" :
            dollarChange > 0 ? "#dc2626" :
            dollarChange < 0 ? "#16a34a" :
            "#64748b";

        tableHTML += `
            <tr>
                <td>${escapeHTML(product)}</td>

                <td>
                    ${previous ? monthLabel(previous.date) : "Not Available"}
                </td>

                <td>
                    ${previous ? money(previous.row.VALUE) : "Not Available"}
                </td>

                <td>
                    ${latest ? monthLabel(latest.date) : "Not Available"}
                </td>

                <td>
                    ${latest ? money(latest.row.VALUE) : "Not Available"}
                </td>

                <td style="color:${changeColor};font-weight:bold;">
                    ${dollarChange !== null
                        ? (dollarChange > 0 ? "+" : "") + money(dollarChange)
                        : "Not Available"}
                </td>

                <td style="color:${changeColor};font-weight:bold;">
                    ${percentageChange !== null
                        ? (percentageChange > 0 ? "+" : "") +
                          percentageChange.toFixed(2) + "%"
                        : "Not Available"}
                </td>
            </tr>
        `;

    });

    tableHTML += `
            </tbody>
        </table>
        </div>
    `;

    tableContainer.innerHTML = tableHTML;

    status.textContent =
        "Comparison generated successfully for " + geo + ".";

    summary.textContent =
        "Comparing " + selectedProducts.length +
        " products across " + months.length + " months.";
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



document.getElementById("compareBtn")
    .addEventListener("click", renderPriceComparison);

const insightButton = document.getElementById("insightBtn");

if (insightButton) {
    insightButton.addEventListener("click", renderPriceInsights);
}

const historyButton = document.getElementById("historyBtn");

if (historyButton) {
    historyButton.addEventListener("click", renderHistoricalAnalysis);
}


const rankingButton = document.getElementById("rankingBtn");

if (rankingButton) {
    rankingButton.addEventListener("click", renderRegionalRankings);
}





// STEP 9.1.2 - CONNECT EXPLORE CATEGORY CARDS

function selectCategory(category) {
    const categoryFilter = document.getElementById("categoryFilter");
    const productSection = document.getElementById("products");

    if (!categoryFilter || !productSection) {
        return;
    }

    // Update the existing category dropdown
    categoryFilter.value = category;

    // Refresh the product list
    renderProducts();

    // Scroll visitors to the filtered products
    productSection.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });
}

// Connect each category card
const categoryCards = [
    {
        id: "categoryGroceries",
        category: "Groceries"
    },
    {
        id: "categoryHousehold",
        category: "Household"
    },
    {
        id: "categoryPersonalCare",
        category: "Personal Care"
    }
];

categoryCards.forEach(item => {
    const card = document.getElementById(item.id);

    if (card) {
        // Mouse click
        card.addEventListener("click", () => {
            selectCategory(item.category);
        });

        // Keyboard accessibility
        card.addEventListener("keydown", event => {
            if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                selectCategory(item.category);
            }
        });
    }
});
