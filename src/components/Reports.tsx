import React, { useEffect, useState, useMemo } from 'react';
import { 
  FileText, 
  Download, 
  Calendar, 
  TrendingUp, 
  Users, 
  Package,
  Search,
  Filter,
  ArrowUpRight,
  ArrowDownRight,
  BarChart3,
  Scale,
  Boxes,
  PieChart as PieChartIcon,
  FileDown,
  ShoppingBag
} from 'lucide-react';
import { collection, onSnapshot, query, orderBy, where, getDocs } from 'firebase/firestore';
import { db } from '../firebase';
import { motion, AnimatePresence } from 'motion/react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  Cell,
  PieChart,
  Pie,
  Legend
} from 'recharts';
import jsPDF from 'jspdf';
import 'jspdf-autotable';

export default function Reports() {
  const [reportType, setReportType] = useState('inventory');
  const [dateRange, setDateRange] = useState({ 
    start: new Date(new Date().setDate(new Date().getDate() - 30)).toISOString().split('T')[0], 
    end: new Date().toISOString().split('T')[0] 
  });
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [clientFilter, setClientFilter] = useState('All');
  
  const [financialData, setFinancialData] = useState<any[]>([]);
  const [riceEntries, setRiceEntries] = useState<any[]>([]);
  const [riceSales, setRiceSales] = useState<any[]>([]);
  const [processingOutputs, setProcessingOutputs] = useState<any[]>([]);
  const [unloadingLogs, setUnloadingLogs] = useState<any[]>([]);
  const [dispatchLogs, setDispatchLogs] = useState<any[]>([]);
  const [labourLogs, setLabourLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const unsubFinancial = onSnapshot(collection(db, 'investments_expenses'), (snapshot) => {
      setFinancialData(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    const unsubRice = onSnapshot(collection(db, 'rice_entries'), (snapshot) => {
      setRiceEntries(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    const unsubSales = onSnapshot(collection(db, 'rice_sales'), (snapshot) => {
      setRiceSales(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    const unsubProcessing = onSnapshot(collection(db, 'processing_outputs'), (snapshot) => {
      setProcessingOutputs(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    const unsubUnloading = onSnapshot(collection(db, 'unloading_logs'), (snapshot) => {
      setUnloadingLogs(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    const unsubDispatch = onSnapshot(collection(db, 'dispatch_logs'), (snapshot) => {
      setDispatchLogs(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    const unsubLabour = onSnapshot(collection(db, 'labour_logs'), (snapshot) => {
      setLabourLogs(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      setLoading(false);
    });

    return () => {
      unsubFinancial();
      unsubRice();
      unsubSales();
      unsubProcessing();
      unsubUnloading();
      unsubDispatch();
      unsubLabour();
    };
  }, []);

  const filterByDate = (items: any[], dateField: string = 'date') => {
    if (!dateRange.start || !dateRange.end) return items;
    return items.filter(item => {
      const itemDate = item[dateField];
      return itemDate >= dateRange.start && itemDate <= dateRange.end;
    });
  };

  // Report Calculations
  const inventoryReport = useMemo(() => {
    const stock: any = {
      paddy: 0,
      whiteRice: 0,
      halfBroken: 0,
      mixedRice: 0
    };

    riceEntries.forEach(entry => {
      stock.paddy += entry.bags;
    });

    unloadingLogs.forEach(log => {
      stock.paddy -= log.bagsUnloaded;
    });

    processingOutputs.forEach(output => {
      stock.whiteRice += output.whiteRiceBags || 0;
      stock.halfBroken += output.halfBrokenBags || 0;
      stock.mixedRice += output.mixedRiceBags || 0;
    });

    dispatchLogs.forEach(log => {
      stock.whiteRice -= log.bagsDelivered;
    });

    return stock;
  }, [riceEntries, unloadingLogs, processingOutputs, dispatchLogs]);

  const plStatement = useMemo(() => {
    let filteredFinancial = filterByDate(financialData);
    if (categoryFilter !== 'All') {
      filteredFinancial = filteredFinancial.filter(f => f.category === categoryFilter);
    }

    const revenue = filteredFinancial.filter(f => f.type === 'Revenue');
    const expenses = filteredFinancial.filter(f => f.type === 'Expense');

    const revenueByCategory = revenue.reduce((acc: any, curr: any) => {
      acc[curr.category] = (acc[curr.category] || 0) + curr.amount;
      return acc;
    }, {});

    const expensesByCategory = expenses.reduce((acc: any, curr: any) => {
      acc[curr.category] = (acc[curr.category] || 0) + curr.amount;
      return acc;
    }, {});

    const totalRevenue = revenue.reduce((sum, r) => sum + r.amount, 0);
    const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);

    const chartData = [
      { name: 'Revenue', value: totalRevenue, color: '#22c55e' },
      { name: 'Expense', value: totalExpenses, color: '#ef4444' }
    ];

    const revenuePieData = Object.entries(revenueByCategory).map(([name, value]) => ({ name, value }));
    const expensePieData = Object.entries(expensesByCategory).map(([name, value]) => ({ name, value }));

    return { 
      revenueByCategory, 
      expensesByCategory, 
      totalRevenue, 
      totalExpenses, 
      netProfit: totalRevenue - totalExpenses,
      chartData,
      revenuePieData,
      expensePieData
    };
  }, [financialData, dateRange, categoryFilter]);

  const yieldReport = useMemo(() => {
    let filteredEntries = filterByDate(riceEntries, 'createdAt');
    if (clientFilter !== 'All') {
      filteredEntries = filteredEntries.filter(e => e.clientName === clientFilter);
    }

    const yieldData = filteredEntries.map(entry => {
      const output = processingOutputs.find(o => o.entryId === entry.id);
      return {
        id: entry.id,
        client: entry.clientName,
        inputWeight: entry.totalWeight,
        outputWeight: output?.totalOutputWeight || 0,
        yield: output?.yieldPercentage || 0,
        date: entry.createdAt?.split('T')[0]
      };
    }).filter(d => d.outputWeight > 0);

    const avgYield = yieldData.length > 0 
      ? yieldData.reduce((sum, d) => sum + d.yield, 0) / yieldData.length 
      : 0;

    return { yieldData, avgYield };
  }, [riceEntries, processingOutputs, dateRange, clientFilter]);

  const payrollReport = useMemo(() => {
    const filteredLabour = filterByDate(labourLogs, 'date');
    
    const monthlyData = filteredLabour.reduce((acc: any, curr: any) => {
      const month = curr.date.substring(0, 7); // YYYY-MM
      if (!acc[month]) {
        acc[month] = { month, totalCost: 0, totalWorkers: 0, entries: 0 };
      }
      acc[month].totalCost += curr.totalCost || 0;
      acc[month].totalWorkers += curr.count || 0;
      acc[month].entries += 1;
      return acc;
    }, {});

    const sortedMonths: any[] = Object.values(monthlyData).sort((a: any, b: any) => b.month.localeCompare(a.month));
    const totalPayroll = sortedMonths.reduce((sum: number, m: any) => sum + m.totalCost, 0);

    return { sortedMonths, totalPayroll };
  }, [labourLogs, dateRange]);

  const riceSalesReport = useMemo(() => {
    const filteredSales = filterByDate(riceSales, 'date');
    const totalRevenue = filteredSales.reduce((sum, s) => sum + s.totalAmount, 0);
    const totalBags = filteredSales.reduce((sum, s) => sum + s.quantityBags, 0);
    
    const salesByCustomer = filteredSales.reduce((acc: any, curr: any) => {
      acc[curr.customerName] = (acc[curr.customerName] || 0) + curr.totalAmount;
      return acc;
    }, {});

    const pieData = Object.entries(salesByCustomer).map(([name, value]) => ({ name, value }));

    return { filteredSales, totalRevenue, totalBags, pieData };
  }, [riceSales, dateRange]);

  const exportToCSV = () => {
    let headers: string[] = [];
    let rows: any[][] = [];
    let filename = `report_${reportType}_${new Date().toISOString().split('T')[0]}.csv`;

    if (reportType === 'inventory') {
      headers = ['Item', 'Current Stock (Bags)'];
      rows = Object.entries(inventoryReport).map(([item, count]) => [
        item.replace(/([A-Z])/g, ' $1').trim(), 
        count
      ]);
    } else if (reportType === 'p&l') {
      headers = ['Category', 'Type', 'Amount'];
      rows = [
        ...Object.entries(plStatement.revenueByCategory).map(([cat, amt]) => [cat, 'Revenue', amt]),
        ...Object.entries(plStatement.expensesByCategory).map(([cat, amt]) => [cat, 'Expense', amt]),
        ['', 'TOTAL REVENUE', plStatement.totalRevenue],
        ['', 'TOTAL EXPENSES', plStatement.totalExpenses],
        ['', 'NET PROFIT', plStatement.netProfit]
      ];
    } else if (reportType === 'yield') {
      headers = ['Date', 'Client', 'Input Weight (kg)', 'Output Weight (kg)', 'Yield %'];
      rows = [
        ...yieldReport.yieldData.map(d => [d.date, d.client, d.inputWeight, d.outputWeight, d.yield.toFixed(2)]),
        ['', '', '', 'AVERAGE YIELD', yieldReport.avgYield.toFixed(2)]
      ];
    } else if (reportType === 'payroll') {
      headers = ['Month', 'Total Workers', 'Entries', 'Total Cost (₹)'];
      rows = [
        ...payrollReport.sortedMonths.map(m => [m.month, m.totalWorkers, m.entries, m.totalCost]),
        ['', '', 'TOTAL PAYROLL', payrollReport.totalPayroll]
      ];
    } else if (reportType === 'rice-sales') {
      headers = ['Date', 'Customer', 'Bags', 'Weight/Bag', 'Price/Kg', 'Total Amount', 'Sieve Size'];
      rows = [
        ...riceSalesReport.filteredSales.map(s => [s.date, s.customerName, s.quantityBags, s.weightPerBag, s.pricePerKg, s.totalAmount, s.sieveSize || '']),
        ['', '', 'TOTAL BAGS', riceSalesReport.totalBags, '', 'TOTAL REVENUE', riceSalesReport.totalRevenue]
      ];
    }

    const csvContent = [headers, ...rows]
      .map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
      
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    link.click();
  };

  const exportToPDF = () => {
    const doc = new jsPDF();
    const title = `Gugan Paddy - ${reportType.toUpperCase()} REPORT`;
    doc.setFontSize(18);
    doc.text(title, 14, 22);
    doc.setFontSize(11);
    doc.text(`Generated on: ${new Date().toLocaleString()}`, 14, 30);
    doc.text(`Date Range: ${dateRange.start} to ${dateRange.end}`, 14, 36);

    if (reportType === 'inventory') {
      (doc as any).autoTable({
        startY: 45,
        head: [['Item', 'Current Stock (Bags)']],
        body: Object.entries(inventoryReport).map(([item, count]) => [item, count]),
        theme: 'grid'
      });
    } else if (reportType === 'p&l') {
      const pl = plStatement;
      doc.text(`Total Revenue: Rs. ${pl.totalRevenue.toLocaleString()}`, 14, 45);
      doc.text(`Total Expenses: Rs. ${pl.totalExpenses.toLocaleString()}`, 14, 51);
      doc.text(`Net Profit: Rs. ${pl.netProfit.toLocaleString()}`, 14, 57);

      (doc as any).autoTable({
        startY: 65,
        head: [['Category', 'Type', 'Amount']],
        body: [
          ...Object.entries(pl.revenueByCategory).map(([cat, amt]) => [cat, 'Revenue', `Rs. ${amt.toLocaleString()}`]),
          ...Object.entries(pl.expensesByCategory).map(([cat, amt]) => [cat, 'Expense', `Rs. ${amt.toLocaleString()}`])
        ],
        theme: 'grid'
      });
    } else if (reportType === 'yield') {
      const y = yieldReport;
      doc.text(`Average Yield: ${y.avgYield.toFixed(2)}%`, 14, 45);
      (doc as any).autoTable({
        startY: 55,
        head: [['Date', 'Client', 'Input (kg)', 'Output (kg)', 'Yield %']],
        body: y.yieldData.map(d => [d.date, d.client, d.inputWeight, d.outputWeight, `${d.yield.toFixed(2)}%`]),
        theme: 'grid'
      });
    } else if (reportType === 'payroll') {
      const p = payrollReport;
      doc.text(`Total Payroll Cost: Rs. ${p.totalPayroll.toLocaleString()}`, 14, 45);
      (doc as any).autoTable({
        startY: 55,
        head: [['Month', 'Total Workers', 'Logs', 'Total Cost']],
        body: p.sortedMonths.map(m => [m.month, m.totalWorkers, m.entries, `Rs. ${m.totalCost.toLocaleString()}`]),
        theme: 'grid'
      });
    } else if (reportType === 'rice-sales') {
      const rs = riceSalesReport;
      doc.text(`Total Revenue: Rs. ${rs.totalRevenue.toLocaleString()}`, 14, 45);
      doc.text(`Total Bags Sold: ${rs.totalBags}`, 14, 51);
      (doc as any).autoTable({
        startY: 60,
        head: [['Date', 'Customer', 'Bags', 'Amount', 'Sieve Size']],
        body: rs.filteredSales.map(s => [s.date, s.customerName, s.quantityBags, `Rs. ${s.totalAmount.toLocaleString()}`, s.sieveSize || '']),
        theme: 'grid'
      });
    }

    doc.save(`report_${reportType}_${new Date().toISOString().split('T')[0]}.pdf`);
  };

  const categories = useMemo(() => {
    const cats = new Set<string>();
    financialData.forEach(f => cats.add(f.category));
    return ['All', ...Array.from(cats)];
  }, [financialData]);

  const clients = useMemo(() => {
    const cls = new Set<string>();
    riceEntries.forEach(e => cls.add(e.clientName));
    return ['All', ...Array.from(cls)];
  }, [riceEntries]);

  if (loading) {
    return (
      <div className="h-64 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-accent-green"></div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-2xl font-bold">Business Intelligence</h3>
          <p className="text-white/40">Analyze operational efficiency and financial performance</p>
        </div>
        <div className="flex gap-3">
          <button 
            onClick={exportToCSV}
            className="btn-secondary flex items-center gap-2 px-4"
            title="Export current data to CSV"
          >
            <Download size={18} />
            <span>Export CSV</span>
          </button>
          <button 
            onClick={exportToPDF}
            className="btn-primary flex items-center gap-2 px-4"
            title="Export current report to PDF"
          >
            <FileDown size={18} />
            <span>Export PDF</span>
          </button>
        </div>
      </div>

      {/* Report Selectors & Filters */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 glass-card p-6">
          <label className="text-xs text-white/40 uppercase font-bold mb-4 block">Report Template</label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[
              { id: 'inventory', label: 'Stock Inventory', icon: Boxes, color: 'text-accent-yellow' },
              { id: 'p&l', label: 'Profit & Loss', icon: PieChartIcon, color: 'text-accent-green' },
              { id: 'rice-sales', label: 'Rice Sales', icon: ShoppingBag, color: 'text-accent-blue' },
              { id: 'yield', label: 'Production Yield', icon: Scale, color: 'text-accent-green' },
              { id: 'payroll', label: 'Labour Payroll', icon: Users, color: 'text-accent-green' }
            ].map((report) => (
              <button
                key={report.id}
                onClick={() => setReportType(report.id)}
                className={`p-4 rounded-2xl border transition-all text-left flex flex-col gap-3 ${
                  reportType === report.id 
                    ? 'bg-accent-green/10 border-accent-green shadow-lg shadow-accent-green/5' 
                    : 'bg-white/5 border-white/5 hover:border-white/10'
                }`}
              >
                <report.icon size={24} className={reportType === report.id ? 'text-accent-green' : 'text-white/20'} />
                <span className={`font-bold text-sm ${reportType === report.id ? 'text-white' : 'text-white/60'}`}>
                  {report.label}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="glass-card p-6 space-y-4">
          <label className="text-xs text-white/40 uppercase font-bold block">Filters</label>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <span className="text-[10px] text-white/20 uppercase">From</span>
                <input 
                  type="date" 
                  className="input-field w-full text-xs"
                  value={dateRange.start}
                  onChange={(e) => setDateRange({...dateRange, start: e.target.value})}
                />
              </div>
              <div className="space-y-1">
                <span className="text-[10px] text-white/20 uppercase">To</span>
                <input 
                  type="date" 
                  className="input-field w-full text-xs"
                  value={dateRange.end}
                  onChange={(e) => setDateRange({...dateRange, end: e.target.value})}
                />
              </div>
            </div>
            
            {reportType === 'p&l' && (
              <div className="space-y-1">
                <span className="text-[10px] text-white/20 uppercase">Category</span>
                <select 
                  className="input-field w-full text-xs"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                >
                  {categories.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                </select>
              </div>
            )}

            {reportType === 'yield' && (
              <div className="space-y-1">
                <span className="text-[10px] text-white/20 uppercase">Client</span>
                <select 
                  className="input-field w-full text-xs"
                  value={clientFilter}
                  onChange={(e) => setClientFilter(e.target.value)}
                >
                  {clients.map(client => <option key={client} value={client}>{client}</option>)}
                </select>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Report Content */}
      <AnimatePresence mode="wait">
        {reportType === 'inventory' && (
          <motion.div 
            key="inventory"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="space-y-6"
          >
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              {Object.entries(inventoryReport).map(([item, count]: any) => (
                <div key={item} className="glass-card p-6 border-t-4 border-accent-yellow">
                  <p className="text-xs text-white/40 uppercase font-bold mb-2">{item.replace(/([A-Z])/g, ' $1')}</p>
                  <p className="text-3xl font-bold">{count.toLocaleString()} <span className="text-sm text-white/20 font-normal">Bags</span></p>
                </div>
              ))}
            </div>
            
            <div className="glass-card p-6">
              <h4 className="font-bold mb-6 flex items-center gap-2">
                <Boxes size={18} className="text-accent-yellow" />
                Current Stock Levels
              </h4>
              <div className="space-y-4">
                {Object.entries(inventoryReport).map(([item, count]: any) => (
                  <div key={item} className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-white/60 capitalize">{item.replace(/([A-Z])/g, ' $1')}</span>
                      <span className="font-bold">{count} Bags</span>
                    </div>
                    <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                      <motion.div 
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.min(100, (count / 1000) * 100)}%` }}
                        className="h-full bg-accent-yellow"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}

        {reportType === 'p&l' && (
          <motion.div 
            key="pl"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="space-y-6"
          >
            {/* P&L Summary */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="glass-card p-6 border-l-4 border-accent-green">
                <p className="text-xs text-white/40 uppercase font-bold mb-2">Total Revenue</p>
                <p className="text-3xl font-bold text-accent-green">₹{plStatement.totalRevenue.toLocaleString()}</p>
              </div>
              <div className="glass-card p-6 border-l-4 border-accent-red">
                <p className="text-xs text-white/40 uppercase font-bold mb-2">Total Expenses</p>
                <p className="text-3xl font-bold text-accent-red">₹{plStatement.totalExpenses.toLocaleString()}</p>
              </div>
              <div className="glass-card p-6 border-l-4 border-accent-green bg-accent-green/5">
                <p className="text-xs text-accent-green uppercase font-bold mb-2">Net Profit</p>
                <p className="text-3xl font-bold text-accent-green">₹{plStatement.netProfit.toLocaleString()}</p>
              </div>
            </div>

            {/* Charts Section */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="glass-card p-6 h-[400px]">
                <h4 className="font-bold mb-6 flex items-center gap-2">
                  <BarChart3 size={18} className="text-accent-green" />
                  Revenue vs Expenses
                </h4>
                <ResponsiveContainer width="100%" height="80%">
                  <BarChart data={plStatement.chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" />
                    <XAxis dataKey="name" stroke="#ffffff40" fontSize={12} />
                    <YAxis stroke="#ffffff40" fontSize={12} />
                    <Tooltip 
                      contentStyle={{ backgroundColor: '#121212', border: '1px solid #ffffff10', borderRadius: '12px' }}
                      itemStyle={{ color: '#fff' }}
                    />
                    <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                      {plStatement.chartData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="glass-card p-6 h-[400px]">
                <h4 className="font-bold mb-6 flex items-center gap-2">
                  <PieChartIcon size={18} className="text-accent-green" />
                  Category Distribution
                </h4>
                <ResponsiveContainer width="100%" height="80%">
                  <PieChart>
                    <Pie
                      data={plStatement.expensePieData.length > 0 ? plStatement.expensePieData : [{ name: 'No Data', value: 1 }]}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={80}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {plStatement.expensePieData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={`hsl(${index * 45}, 70%, 50%)`} />
                      ))}
                    </Pie>
                    <Tooltip 
                      contentStyle={{ backgroundColor: '#121212', border: '1px solid #ffffff10', borderRadius: '12px' }}
                    />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="glass-card p-6">
                <h4 className="font-bold mb-6 text-accent-green">Revenue Breakdown</h4>
                <div className="space-y-4">
                  {Object.entries(plStatement.revenueByCategory).map(([cat, amt]: any) => (
                    <div key={cat} className="flex justify-between items-center p-3 bg-white/5 rounded-xl">
                      <span className="text-sm text-white/60">{cat}</span>
                      <span className="font-bold text-accent-green">₹{amt.toLocaleString()}</span>
                    </div>
                  ))}
                  {Object.keys(plStatement.revenueByCategory).length === 0 && (
                    <p className="text-center py-8 text-white/20 italic text-sm">No revenue recorded in this period</p>
                  )}
                </div>
              </div>
              <div className="glass-card p-6">
                <h4 className="font-bold mb-6 text-accent-red">Expense Breakdown</h4>
                <div className="space-y-4">
                  {Object.entries(plStatement.expensesByCategory).map(([cat, amt]: any) => (
                    <div key={cat} className="flex justify-between items-center p-3 bg-white/5 rounded-xl">
                      <span className="text-sm text-white/60">{cat}</span>
                      <span className="font-bold text-accent-red">₹{amt.toLocaleString()}</span>
                    </div>
                  ))}
                  {Object.keys(plStatement.expensesByCategory).length === 0 && (
                    <p className="text-center py-8 text-white/20 italic text-sm">No expenses recorded in this period</p>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {reportType === 'rice-sales' && (
          <motion.div 
            key="rice-sales"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="space-y-6"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="glass-card p-6 border-l-4 border-accent-blue">
                <p className="text-xs text-white/40 uppercase font-bold mb-2">Total Sales Revenue</p>
                <p className="text-3xl font-bold text-accent-blue">₹{riceSalesReport.totalRevenue.toLocaleString()}</p>
              </div>
              <div className="glass-card p-6 border-l-4 border-accent-yellow">
                <p className="text-xs text-white/40 uppercase font-bold mb-2">Total Bags Sold</p>
                <p className="text-3xl font-bold text-accent-yellow">{riceSalesReport.totalBags.toLocaleString()} Bags</p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="glass-card p-6 h-[400px]">
                <h4 className="font-bold mb-6 flex items-center gap-2">
                  <PieChartIcon size={18} className="text-accent-blue" />
                  Sales by Customer
                </h4>
                <ResponsiveContainer width="100%" height="80%">
                  <PieChart>
                    <Pie
                      data={riceSalesReport.pieData.length > 0 ? riceSalesReport.pieData : [{ name: 'No Data', value: 1 }]}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={80}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {riceSalesReport.pieData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={`hsl(${index * 60}, 70%, 50%)`} />
                      ))}
                    </Pie>
                    <Tooltip 
                      contentStyle={{ backgroundColor: '#121212', border: '1px solid #ffffff10', borderRadius: '12px' }}
                    />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="glass-card overflow-hidden">
                <div className="p-6 border-b border-white/5">
                  <h4 className="font-bold flex items-center gap-2">
                    <FileText size={18} className="text-accent-blue" />
                    Recent Sales Transactions
                  </h4>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead className="text-xs text-white/40 uppercase tracking-wider border-b border-white/5">
                      <tr>
                        <th className="px-6 py-4">Date</th>
                        <th className="px-6 py-4">Customer</th>
                        <th className="px-6 py-4 text-right">Bags</th>
                        <th className="px-6 py-4 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {riceSalesReport.filteredSales.map((sale) => (
                        <tr key={sale.id} className="hover:bg-white/5 transition-colors">
                          <td className="px-6 py-4 text-sm">{sale.date}</td>
                          <td className="px-6 py-4 text-sm font-medium">{sale.customerName}</td>
                          <td className="px-6 py-4 text-sm text-right text-white/60">{sale.quantityBags}</td>
                          <td className="px-6 py-4 text-sm text-right font-bold text-accent-blue">₹{sale.totalAmount.toLocaleString()}</td>
                        </tr>
                      ))}
                      {riceSalesReport.filteredSales.length === 0 && (
                        <tr>
                          <td colSpan={4} className="px-6 py-12 text-center text-white/20 italic">
                            No sales records for this period
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {reportType === 'yield' && (
          <motion.div 
            key="yield"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="space-y-6"
          >
            <div className="glass-card p-8 text-center bg-accent-green/5 border border-accent-green/20">
              <p className="text-sm text-accent-green mb-2 uppercase tracking-wider font-bold">Average Production Yield</p>
              <p className="text-5xl font-bold text-accent-green">{yieldReport.avgYield.toFixed(2)}%</p>
              <p className="text-xs text-white/20 mt-4">Based on {yieldReport.yieldData.length} processing batches</p>
            </div>

            <div className="glass-card overflow-hidden">
              <div className="p-6 border-b border-white/5">
                <h4 className="font-bold flex items-center gap-2">
                  <Scale size={18} className="text-accent-green" />
                  Batch Performance Details
                </h4>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="text-xs text-white/40 uppercase tracking-wider border-b border-white/5">
                    <tr>
                      <th className="px-6 py-4">Date</th>
                      <th className="px-6 py-4">Client</th>
                      <th className="px-6 py-4 text-right">Input (kg)</th>
                      <th className="px-6 py-4 text-right">Output (kg)</th>
                      <th className="px-6 py-4 text-right">Yield %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {yieldReport.yieldData.map((batch) => (
                      <tr key={batch.id} className="hover:bg-white/5 transition-colors">
                        <td className="px-6 py-4 text-sm">{batch.date}</td>
                        <td className="px-6 py-4 text-sm font-medium">{batch.client}</td>
                        <td className="px-6 py-4 text-sm text-right text-white/60">{batch.inputWeight.toLocaleString()}</td>
                        <td className="px-6 py-4 text-sm text-right text-white/60">{batch.outputWeight.toLocaleString()}</td>
                        <td className="px-6 py-4 text-sm text-right font-bold text-accent-green">{batch.yield.toFixed(2)}%</td>
                      </tr>
                    ))}
                    {yieldReport.yieldData.length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-6 py-12 text-center text-white/20 italic">
                          No production data available for the selected period
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </motion.div>
        )}

        {reportType === 'payroll' && (
          <motion.div 
            key="payroll"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="space-y-6"
          >
            <div className="glass-card p-8 text-center bg-accent-green/5 border border-accent-green/20">
              <p className="text-sm text-accent-green mb-2 uppercase tracking-wider font-bold">Total Payroll for Period</p>
              <p className="text-5xl font-bold text-accent-green">₹{payrollReport.totalPayroll.toLocaleString()}</p>
              <p className="text-xs text-white/20 mt-4">Calculated from {labourLogs.length} daily logs</p>
            </div>

            <div className="glass-card overflow-hidden">
              <div className="p-6 border-b border-white/5">
                <h4 className="font-bold flex items-center gap-2">
                  <Users size={18} className="text-accent-green" />
                  Monthly Labour Summary
                </h4>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="text-xs text-white/40 uppercase tracking-wider border-b border-white/5">
                    <tr>
                      <th className="px-6 py-4">Month</th>
                      <th className="px-6 py-4 text-right">Total Workers</th>
                      <th className="px-6 py-4 text-right">Daily Logs</th>
                      <th className="px-6 py-4 text-right">Total Cost (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {payrollReport.sortedMonths.map((month: any) => (
                      <tr key={month.month} className="hover:bg-white/5 transition-colors">
                        <td className="px-6 py-4 text-sm font-medium">
                          {new Date(month.month + '-01').toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                        </td>
                        <td className="px-6 py-4 text-sm text-right text-white/60">{month.totalWorkers.toLocaleString()}</td>
                        <td className="px-6 py-4 text-sm text-right text-white/60">{month.entries}</td>
                        <td className="px-6 py-4 text-sm text-right font-bold text-accent-green">₹{month.totalCost.toLocaleString()}</td>
                      </tr>
                    ))}
                    {payrollReport.sortedMonths.length === 0 && (
                      <tr>
                        <td colSpan={4} className="px-6 py-12 text-center text-white/20 italic">
                          No labour logs available for the selected period
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}


