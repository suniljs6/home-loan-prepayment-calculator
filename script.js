document.addEventListener('DOMContentLoaded', () => {
    const principalLeftInput = document.getElementById('principalLeft');
    const annualInterestRateInput = document.getElementById('annualInterestRate');
    const currentMonthsLeftInput = document.getElementById('currentMonthsLeft');
    const monthlyPrepaymentInput = document.getElementById('monthlyPrepayment');
    const lumpSumPrepaymentInput = document.getElementById('lumpSumPrepayment');
    const lumpSumMonthInput = document.getElementById('lumpSumMonth');

    const calculateBtn = document.getElementById('calculateBtn');
    const resetBtn = document.getElementById('resetBtn');
    const errorMessageDiv = document.getElementById('errorMessage');

    const originalEmiSpan = document.getElementById('originalEmi');
    const newTenureMonthsSpan = document.getElementById('newTenureMonths');
    const newTenureYearsSpan = document.getElementById('newTenureYears');
    const monthsSavedSpan = document.getElementById('monthsSaved');
    const interestSavedSpan = document.getElementById('interestSaved');

    // Renamed button
    const downloadAmortizationBtn = document.getElementById('downloadAmortizationBtn');
    const amortizationTableContainer = document.querySelector('.amortization-table-container');
    const amortizationTableBody = document.querySelector('#amortizationTable tbody');

    const ctx = document.getElementById('amortizationChart').getContext('2d');
    let amortizationChart; // Declare chart variable globally so we can destroy/recreate

    // Data storage for CSV download (will be populated during calculation)
    let amortizationDataForCSV = [];

    // Function to format numbers as Indian Rupees
    const formatCurrency = (amount, includeSymbol = true) => {
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            minimumFractionDigits: (amount % 1 !== 0 && Math.abs(amount) > 0.01) ? 2 : 0, // Show 2 decimals if not whole number and significant
            maximumFractionDigits: 2
        }).format(amount);
    };
    
    // Function to format numbers for CSV (no symbols, just plain number or 2 decimal places)
    const formatNumberForCSV = (amount) => {
        if (typeof amount !== 'number') return amount;
        return parseFloat(amount).toFixed(2);
    };

    // Function to calculate EMI
    const calculateEMI = (principal, annualRate, tenureMonths) => {
        if (principal <= 0 || tenureMonths <= 0 || annualRate < 0) return 0;

        const monthlyRate = (annualRate / 100) / 12;

        if (monthlyRate === 0) { // Simple division if interest rate is 0
            return principal / tenureMonths;
        }

        const emi = principal * monthlyRate * Math.pow(1 + monthlyRate, tenureMonths) / (Math.pow(1 + monthlyRate, tenureMonths) - 1);
        return emi;
    };

    // Function to display error message
    const displayError = (message) => {
        errorMessageDiv.textContent = message;
        errorMessageDiv.style.display = 'block';
    };

    // Function to hide error message
    const hideError = () => {
        errorMessageDiv.style.display = 'none';
    };

    // Initialize the chart
    const initChart = (principal, months) => {
        if (amortizationChart) {
            amortizationChart.destroy(); // Destroy previous chart instance
        }
        amortizationChart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: Array.from({ length: months + 1 }, (_, i) => i), // Months 0 to max months
                datasets: [{
                    label: 'Original Plan',
                    data: [], // Will be filled
                    borderColor: 'rgb(75, 192, 192)',
                    tension: 0.1,
                    fill: false
                }, {
                    label: 'With Prepayments',
                    data: [], // Will be filled
                    borderColor: 'rgb(255, 99, 132)',
                    tension: 0.1,
                    fill: false
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    title: {
                        display: true,
                        text: 'Principal Balance Over Time',
                        font: {
                            size: 16
                        }
                    },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                let label = context.dataset.label || '';
                                if (label) {
                                    label += ': ';
                                }
                                if (context.parsed.y !== null) {
                                    label += formatCurrency(context.parsed.y, true); // Use currency symbol for tooltip
                                }
                                return label;
                            }
                        }
                    }
                },
                scales: {
                    x: {
                        title: {
                            display: true,
                            text: 'Months'
                        },
                        beginAtZero: true,
                        type: 'linear'
                    },
                    y: {
                        title: {
                            display: true,
                            text: 'Principal Left (₹)'
                        },
                        beginAtZero: true,
                        ticks: {
                            callback: function(value, index, values) {
                                return formatCurrency(value, true); // Format y-axis labels
                            }
                        }
                    }
                }
            }
        });
    };

    // Function to download the amortization schedule as CSV
    const downloadAmortizationScheduleCSV = () => {
        if (amortizationDataForCSV.length === 0) {
            displayError("No amortization data available to download. Please calculate the impact first.");
            return;
        }

        const headers = [
            "Month", "Starting Principal", "EMI (Paid)", "Recurring Prepayment", 
            "Lump Sum Prepayment", "Total Principal Paid", "Interest Paid", "Ending Principal"
        ];
        
        let csvContent = headers.map(h => `"${h}"`).join(',') + '\n';

        amortizationDataForCSV.forEach(row => {
            const rowValues = [
                row.month,
                formatNumberForCSV(row.startingPrincipal),
                formatNumberForCSV(row.emiPaid),
                formatNumberForCSV(row.recPrepayment),
                formatNumberForCSV(row.lumpSumPrepayment),
                formatNumberForCSV(row.totalPrincipalPaid),
                formatNumberForCSV(row.interestPaid),
                formatNumberForCSV(row.endingPrincipal)
            ];
            csvContent += rowValues.map(val => `"${val}"`).join(',') + '\n';
        });

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', 'amortization_schedule.csv');
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };


    calculateBtn.addEventListener('click', () => {
        hideError(); // Clear previous errors

        const principalLeft = parseFloat(principalLeftInput.value);
        const annualInterestRate = parseFloat(annualInterestRateInput.value);
        const currentMonthsLeft = parseInt(currentMonthsLeftInput.value);
        const monthlyPrepayment = parseFloat(monthlyPrepaymentInput.value);
        const lumpSumPrepayment = parseFloat(lumpSumPrepaymentInput.value);
        const lumpSumMonth = parseInt(lumpSumMonthInput.value);

        // Basic validation
        if (isNaN(principalLeft) || principalLeft <= 0) {
            displayError('Please enter a valid Principal Left (greater than 0).');
            return;
        }
        if (isNaN(annualInterestRate) || annualInterestRate < 0) {
            displayError('Please enter a valid Annual Interest Rate (0 or greater).');
            return;
        }
        if (isNaN(currentMonthsLeft) || currentMonthsLeft <= 0) {
            displayError('Please enter valid Current Months Left (greater than 0).');
            return;
        }
        if (isNaN(monthlyPrepayment) || monthlyPrepayment < 0) {
            displayError('Please enter a valid Recurring Monthly Prepayment (0 or greater).');
            return;
        }
        if (isNaN(lumpSumPrepayment) || lumpSumPrepayment < 0) {
            displayError('Please enter a valid One-Time Lump Sum Prepayment (0 or greater).');
            return;
        }
        if (isNaN(lumpSumMonth) || lumpSumMonth < 1) {
            displayError('Please enter a valid month for Lump Sum Prepayment (1 or greater).');
            return;
        }
        if (lumpSumMonth > currentMonthsLeft + 100 && lumpSumPrepayment > 0) { // Only warn if prepayment exists and month is too far
             displayError(`Lump sum month (${lumpSumMonth}) seems too far in the future compared to current loan tenure (${currentMonthsLeft}).`);
             return;
        }


        const monthlyRate = (annualInterestRate / 100) / 12;

        // --- Step 1: Calculate Original EMI ---
        const originalEmi = calculateEMI(principalLeft, annualInterestRate, currentMonthsLeft);
        if (isNaN(originalEmi) || originalEmi <= 0) {
            displayError('Could not calculate original EMI. Please check your inputs.');
            return;
        }
        originalEmiSpan.textContent = formatCurrency(originalEmi, true);


        // --- Prepare data for Chart ---
        const originalPrincipalData = [principalLeft];
        const prepaymentPrincipalData = [principalLeft];
        
        // --- Step 2a: Simulate Original Repayment (for graph and accurate total interest) ---
        let tempPrincipalForOriginal = principalLeft;
        let accurateOriginalTotalInterest = 0;
        let originalTenure = 0;
        for (let month = 1; month <= currentMonthsLeft; month++) {
            if (tempPrincipalForOriginal <= 0) {
                originalTenure = month - 1;
                break;
            }
            const interest = tempPrincipalForOriginal * monthlyRate;
            const principalPayment = originalEmi - interest;

            accurateOriginalTotalInterest += interest;
            tempPrincipalForOriginal -= principalPayment;
            
            originalPrincipalData.push(Math.max(0, tempPrincipalForOriginal)); // Ensure non-negative
            originalTenure = month;
        }
        if (tempPrincipalForOriginal > 0 && originalTenure < currentMonthsLeft) {
            originalTenure = currentMonthsLeft; // Assume it continues for full currentMonthsLeft if not fully paid
        }
        // Ensure originalPrincipalData has a point for the end of the original tenure if it was cut short
        if (originalPrincipalData.length <= originalTenure) {
             originalPrincipalData.push(Math.max(0, tempPrincipalForOriginal)); // Add final point
        }


        // --- Step 2b: Simulate Repayment WITH Prepayment ---
        let currentPrincipal = principalLeft;
        let newTenure = 0;
        let totalInterestPaidWithPrepayment = 0;
        
        amortizationTableBody.innerHTML = ''; // Clear previous table data
        amortizationDataForCSV = []; // Clear previous CSV data

        const maxSimulationMonths = currentMonthsLeft + Math.ceil(currentMonthsLeft / 2); // Allow 50% more months
        const simulationLimit = Math.min(maxSimulationMonths, 1200); // Absolute max 100 years

        for (let month = 1; month <= simulationLimit; month++) {
            if (currentPrincipal <= 0) {
                newTenure = month - 1;
                break;
            }

            const interestThisMonth = currentPrincipal * monthlyRate;
            let principalPaidFromEMI = originalEmi - interestThisMonth;

            if (principalPaidFromEMI < 0) principalPaidFromEMI = 0;

            let currentMonthLumpSum = 0;
            if (month === lumpSumMonth) {
                currentMonthLumpSum = lumpSumPrepayment;
            }

            let totalPrincipalReduction = principalPaidFromEMI + monthlyPrepayment + currentMonthLumpSum;

            if (totalPrincipalReduction > currentPrincipal) {
                totalPrincipalReduction = currentPrincipal;
            }
            
            let actualEMIPaid = originalEmi;
            if (currentPrincipal - totalPrincipalReduction <= 0) { // If this payment clears the loan
                 actualEMIPaid = currentPrincipal + interestThisMonth - monthlyPrepayment - currentMonthLumpSum;
                 if (actualEMIPaid < 0) actualEMIPaid = 0; 
                 if (actualEMIPaid > originalEmi) actualEMIPaid = originalEmi;
            }

            totalInterestPaidWithPrepayment += interestThisMonth;
            const startingPrincipalForMonth = currentPrincipal;
            currentPrincipal -= totalPrincipalReduction;

            // Store data for CSV
            amortizationDataForCSV.push({
                month: month,
                startingPrincipal: startingPrincipalForMonth,
                emiPaid: actualEMIPaid,
                recPrepayment: monthlyPrepayment,
                lumpSumPrepayment: currentMonthLumpSum,
                totalPrincipalPaid: totalPrincipalReduction,
                interestPaid: interestThisMonth,
                endingPrincipal: Math.max(0, currentPrincipal)
            });

            // Add row to amortization table (formatted for display)
            const row = amortizationTableBody.insertRow();
            row.insertCell().textContent = month;
            row.insertCell().textContent = formatCurrency(startingPrincipalForMonth, true);
            row.insertCell().textContent = formatCurrency(actualEMIPaid, true);
            row.insertCell().textContent = formatCurrency(monthlyPrepayment, true);
            row.insertCell().textContent = formatCurrency(currentMonthLumpSum, true);
            row.insertCell().textContent = formatCurrency(totalPrincipalReduction, true);
            row.insertCell().textContent = formatCurrency(interestThisMonth, true);
            row.insertCell().textContent = formatCurrency(Math.max(0, currentPrincipal), true);
            
            prepaymentPrincipalData.push(Math.max(0, currentPrincipal));

            if (currentPrincipal <= 0) {
                newTenure = month;
                break;
            }
        }
        
        if (currentPrincipal > 0 && newTenure === 0) { // Check if loop completed without paying off
            displayError("Loan could not be fully paid within the simulation period. Consider increasing max simulation months.");
            return;
        }
        if (newTenure === 0 && principalLeft > 0) newTenure = 1; // Minimum 1 month if there's principal

        // Pad data for graph alignment if one tenure is shorter than the other
        const maxFinalTenure = Math.max(originalTenure, newTenure);
        
        // Pad original data
        while (originalPrincipalData.length <= maxFinalTenure) {
            originalPrincipalData.push(0);
        }
        // Pad prepayment data
        while (prepaymentPrincipalData.length <= maxFinalTenure) {
            prepaymentPrincipalData.push(0);
        }

        // Update month labels for the chart to cover the maximum tenure
        amortizationChart.data.labels = Array.from({ length: maxFinalTenure + 1 }, (_, i) => i);

        // Update chart data
        amortizationChart.data.datasets[0].data = originalPrincipalData;
        amortizationChart.data.datasets[1].data = prepaymentPrincipalData;
        amortizationChart.update();


        // --- Step 3: Calculate and Display Results ---
        const savedMonths = currentMonthsLeft - newTenure;
        const savedInterest = accurateOriginalTotalInterest - totalInterestPaidWithPrepayment;

        newTenureMonthsSpan.textContent = `${newTenure} months`;
        newTenureYearsSpan.textContent = `(${Math.round(newTenure / 12 * 100) / 100} years)`;
        monthsSavedSpan.textContent = savedMonths;
        interestSavedSpan.textContent = formatCurrency(savedInterest, true);
    });

    resetBtn.addEventListener('click', () => {
        principalLeftInput.value = "2500000";
        annualInterestRateInput.value = "7.5";
        currentMonthsLeftInput.value = "240";
        monthlyPrepaymentInput.value = "1000";
        lumpSumPrepaymentInput.value = "50000";
        lumpSumMonthInput.value = "6";

        originalEmiSpan.textContent = '₹ 0.00';
        newTenureMonthsSpan.textContent = '0 months';
        newTenureYearsSpan.textContent = '(0.00 years)';
        monthsSavedSpan.textContent = '0';
        interestSavedSpan.textContent = '₹ 0.00';

        amortizationTableBody.innerHTML = '';
        amortizationDataForCSV = []; // Clear CSV data on reset

        hideError();

        // Reset chart
        if (amortizationChart) {
            // Re-initialize chart to reset labels and datasets properly
            initChart(parseFloat(principalLeftInput.value), parseInt(currentMonthsLeftInput.value));
        }
    });

    // Changed event listener to call download function
    downloadAmortizationBtn.addEventListener('click', downloadAmortizationScheduleCSV);

    // Initial chart setup and calculation on load for default values
    initChart(parseFloat(principalLeftInput.value), parseInt(currentMonthsLeftInput.value));
    calculateBtn.click();
});