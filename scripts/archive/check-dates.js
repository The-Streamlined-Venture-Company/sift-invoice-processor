import fetch from 'node-fetch';

async function checkDates() {
  const response = await fetch('http://localhost:3001/api/invoices');
  const data = await response.json();
  
  console.log(`Total invoices: ${data.invoices.length}\n`);
  
  const dateGroups = {};
  const today = new Date();
  const currentMonth = today.toISOString().slice(0, 7);
  
  data.invoices.forEach(inv => {
    const date = inv.invoice_date;
    if (date) {
      const month = date.slice(0, 7);
      dateGroups[month] = (dateGroups[month] || 0) + 1;
    } else {
      dateGroups['No date'] = (dateGroups['No date'] || 0) + 1;
    }
  });
  
  console.log('Invoice dates by month:');
  Object.entries(dateGroups)
    .sort((a, b) => b[0].localeCompare(a[0]))
    .forEach(([month, count]) => {
      const marker = month === currentMonth ? ' <- Current month' : '';
      console.log(`  ${month}: ${count} invoices${marker}`);
    });
    
  // Check if any are in current month
  const currentMonthInvoices = data.invoices.filter(inv => 
    inv.invoice_date && inv.invoice_date.startsWith(currentMonth)
  );
  
  console.log(`\nInvoices in current month (${currentMonth}): ${currentMonthInvoices.length}`);
  
  if (currentMonthInvoices.length === 0) {
    console.log('\n⚠️  No invoices in current month - this is why they don\'t show in dashboard!');
    console.log('   The dashboard defaults to "This Month" view.');
    console.log('   Change the time filter to "All Time" or "Last 6 Months" to see them.');
  }
}

checkDates();