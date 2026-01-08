import React, { useState, useEffect } from "react";
import QRCode from "react-qr-code";
import { supabase } from "./supabaseClient";
import "./App.css";

// --- HELPER: Number to Words ---
const numToWords = (num) => {
  const a = ["", "One ", "Two ", "Three ", "Four ", "Five ", "Six ", "Seven ", "Eight ", "Nine ", "Ten ", "Eleven ", "Twelve ", "Thirteen ", "Fourteen ", "Fifteen ", "Sixteen ", "Seventeen ", "Eighteen ", "Nineteen "];
  const b = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
  if ((num = num.toString()).length > 9) return "Overflow";
  const n = ("000000000" + num).substr(-9).match(/^(\d{2})(\d{2})(\d{2})(\d{1})(\d{2})$/);
  if (!n) return "";
  let str = "";
  str += (Number(n[1]) !== 0) ? (a[Number(n[1])] || b[n[1][0]] + " " + a[n[1][1]]) + "Crore " : "";
  str += (Number(n[2]) !== 0) ? (a[Number(n[2])] || b[n[2][0]] + " " + a[n[2][1]]) + "Lakh " : "";
  str += (Number(n[3]) !== 0) ? (a[Number(n[3])] || b[n[3][0]] + " " + a[n[3][1]]) + "Thousand " : "";
  str += (Number(n[4]) !== 0) ? (a[Number(n[4])] || b[n[4][0]] + " " + a[n[4][1]]) + "Hundred " : "";
  str += (Number(n[5]) !== 0) ? ((str !== "") ? "and " : "") + (a[Number(n[5])] || b[n[5][0]] + " " + a[n[5][1]]) : "";
  return str.trim() + " Only";
};

function App() {
  const [activeTab, setActiveTab] = useState("editor");
  const [historyList, setHistoryList] = useState([]);
  const [loading, setLoading] = useState(false);

  // --- INITIAL DATA ---
  const [company, setCompany] = useState(() => {
    const saved = localStorage.getItem("transport_company_data_v2");
    return saved ? JSON.parse(saved) : {
      name: "KHAN TRANSPORT CORPORATION",
      subHeader: "Transport Contractor & Commission Agent",
      address: "Plot No. 673, Road No. 6, Steel Market, Kalamboli, Navi Mumbai",
      pan: "AWUPK6885H",
      bankName: "TJSB Sahakari Bank Ltd.",
      branch: "Mumbra",
      accountNo: "12912100000009",
      ifsc: "TJSB0000129",
      upiId: "",
      logo: null,
    };
  });

  const [billDetails, setBillDetails] = useState({
    clientName: "Dev",
    billNo: "111",
    date: new Date().toISOString().slice(0, 10),
    gstRate: 0,
  });

  const [items, setItems] = useState([
    { date: "", truckNo: "", particulars: "", weight: "", rate: "", amount: 0 },
  ]);

  const [charges, setCharges] = useState({
    loading: 0, unloading: 0, kanta: 0, other: 0,
  });

  useEffect(() => {
    localStorage.setItem("transport_company_data_v2", JSON.stringify(company));
  }, [company]);

  // --- SUPABASE & ACTIONS ---
  const saveToHistory = async () => {
    setLoading(true);
    const itemTotal = items.reduce((acc, item) => acc + (parseFloat(item.amount) || 0), 0);
    const extra = parseFloat(charges.loading||0) + parseFloat(charges.unloading||0) + parseFloat(charges.kanta||0) + parseFloat(charges.other||0);
    const taxable = itemTotal + extra;
    const gstAmt = (taxable * (parseFloat(billDetails.gstRate)||0)) / 100;
    const grandTotal = taxable + gstAmt;

    const payload = {
      bill_no: billDetails.billNo,
      client_name: billDetails.clientName,
      bill_date: billDetails.date,
      grand_total: grandTotal,
      full_invoice_data: { company, billDetails, items, charges }
    };

    const { error } = await supabase.from('invoices').insert([payload]);
    if (error) alert("Error saving: " + error.message);
    else {
      alert("Bill Saved Successfully!");
      fetchHistory();
    }
    setLoading(false);
  };

  const fetchHistory = async () => {
    setLoading(true);
    const { data, error } = await supabase.from('invoices').select('*').order('created_at', { ascending: false });
    if (!error) setHistoryList(data);
    setLoading(false);
  };

  const loadBill = (invoice) => {
    const data = invoice.full_invoice_data;
    if (data) {
      setCompany(data.company);
      setBillDetails(data.billDetails);
      setItems(data.items);
      setCharges(data.charges);
      setActiveTab("editor");
    }
  };

  const deleteBill = async (id) => {
    if(!window.confirm("Delete this bill?")) return;
    const { error } = await supabase.from('invoices').delete().eq('id', id);
    if (!error) fetchHistory();
  };

  // --- CALCS ---
  const itemTotal = items.reduce((acc, item) => acc + (parseFloat(item.amount) || 0), 0);
  const taxableAmount = itemTotal + parseFloat(charges.loading||0) + parseFloat(charges.unloading||0) + parseFloat(charges.kanta||0) + parseFloat(charges.other||0);
  const gstPercent = parseFloat(billDetails.gstRate) || 0;
  const cgst = (taxableAmount * (gstPercent/2)) / 100;
  const sgst = (taxableAmount * (gstPercent/2)) / 100;
  const grandTotal = taxableAmount + cgst + sgst;
  const amountInWords = numToWords(Math.round(grandTotal));
  const upiString = `upi://pay?pa=${company.upiId}&pn=${encodeURIComponent(company.name)}&am=${grandTotal.toFixed(2)}&cu=INR`;

  // --- UI HANDLERS ---
  const handleLogoUpload = (e) => {
    const file = e.target.files[0];
    if(file) {
      const reader = new FileReader();
      reader.onloadend = () => setCompany({ ...company, logo: reader.result });
      reader.readAsDataURL(file);
    }
  };

  const handleItemChange = (i, f, v) => {
    const n = [...items]; n[i][f] = v;
    if(f === 'weight' || f === 'rate') n[i].amount = ((parseFloat(n[i].weight)||0) * (parseFloat(n[i].rate)||0)).toFixed(2);
    setItems(n);
  };

  return (
    <div className="app-container">
      {/* LEFT SIDE: EDITOR */}
      <div className="editor-panel">
        <div style={{display:'flex', marginBottom:'20px', borderBottom:'1px solid #ddd'}}>
          <button style={{flex:1, padding:'10px', background: activeTab==='editor'?'#ddd':'#fff', border:'none', cursor:'pointer', fontWeight:'bold'}} onClick={()=>setActiveTab('editor')}>EDITOR</button>
          <button style={{flex:1, padding:'10px', background: activeTab==='history'?'#ddd':'#fff', border:'none', cursor:'pointer', fontWeight:'bold'}} onClick={()=>{setActiveTab('history'); fetchHistory();}}>HISTORY</button>
        </div>

        {activeTab === 'editor' ? (
          <>
            <h2 style={{marginTop:0}}>Create Bill</h2>
            <div className="form-group"><label>Company Name</label><input value={company.name} onChange={e=>setCompany({...company, name:e.target.value})} /></div>
            <div className="form-group"><label>Address</label><textarea rows="3" value={company.address} onChange={e=>setCompany({...company, address:e.target.value})} /></div>
            <div className="form-group"><label>Logo</label><input type="file" onChange={handleLogoUpload} accept="image/*" /></div>

            <hr/><h3>Bank & UPI</h3>
            <div className="form-group"><label>Bank Name</label><input value={company.bankName} onChange={e=>setCompany({...company, bankName:e.target.value})} /></div>
            <div className="form-group"><label>Account No</label><input value={company.accountNo} onChange={e=>setCompany({...company, accountNo:e.target.value})} /></div>
            <div className="form-group"><label>IFSC</label><input value={company.ifsc} onChange={e=>setCompany({...company, ifsc:e.target.value})} /></div>
            <div className="form-group"><label>UPI ID</label><input placeholder="user@upi" value={company.upiId} onChange={e=>setCompany({...company, upiId:e.target.value})} /></div>

            <hr/><h3>Bill Details</h3>
            <div className="form-group"><label>Client</label><input value={billDetails.clientName} onChange={e=>setBillDetails({...billDetails, clientName:e.target.value})} /></div>
            <div className="form-group"><label>Bill No</label><input value={billDetails.billNo} onChange={e=>setBillDetails({...billDetails, billNo:e.target.value})} /></div>
            <div className="form-group"><label>Date</label><input type="date" value={billDetails.date} onChange={e=>setBillDetails({...billDetails, date:e.target.value})} /></div>
            <div className="form-group"><label>GST</label><select value={billDetails.gstRate} onChange={e=>setBillDetails({...billDetails, gstRate:e.target.value})}><option value="0">0%</option><option value="5">5%</option><option value="12">12%</option></select></div>

            <hr/><h3>Items</h3>
            {items.map((item, index) => (
              <div key={index} style={{background:'#f9f9f9', padding:'10px', marginBottom:'10px', border:'1px solid #ddd'}}>
                <div style={{display:'flex', gap:'5px', marginBottom:'5px'}}>
                   <input placeholder="Date" value={item.date} onChange={e=>handleItemChange(index,'date',e.target.value)} style={{width:'30%'}} />
                   <input placeholder="Truck No" value={item.truckNo} onChange={e=>handleItemChange(index,'truckNo',e.target.value)} style={{width:'70%'}} />
                </div>
                <input placeholder="Particulars" value={item.particulars} onChange={e=>handleItemChange(index,'particulars',e.target.value)} style={{marginBottom:5}} />
                <div style={{display:'flex', gap:'5px'}}>
                  <input placeholder="Wt" type="number" value={item.weight} onChange={e=>handleItemChange(index,'weight',e.target.value)} />
                  <input placeholder="Rate" type="number" value={item.rate} onChange={e=>handleItemChange(index,'rate',e.target.value)} />
                </div>
                {items.length>1 && <button className="btn btn-red" onClick={()=>setItems(items.filter((_,i)=>i!==index))}>Delete</button>}
              </div>
            ))}
            <button className="btn btn-primary" onClick={()=>setItems([...items, {date:"", truckNo:"", particulars:"", weight:"", rate:"", amount:0}])}>+ Add Item</button>

            <hr/><h3>Charges</h3>
            <div className="form-group"><label>Loading</label><input type="number" value={charges.loading} onChange={e=>setCharges({...charges, loading:e.target.value})} /></div>
            <div className="form-group"><label>Unloading</label><input type="number" value={charges.unloading} onChange={e=>setCharges({...charges, unloading:e.target.value})} /></div>
            <div className="form-group"><label>Kanta</label><input type="number" value={charges.kanta} onChange={e=>setCharges({...charges, kanta:e.target.value})} /></div>
            
            <div style={{display:'flex', gap:'10px', marginTop:'20px'}}>
              <button className="btn btn-primary" onClick={saveToHistory} disabled={loading}>{loading?"Saving...":"Save"}</button>
              <button className="btn btn-green" onClick={()=>window.print()}>Print</button>
            </div>
          </>
        ) : (
          <>
            <h2>Saved Bills</h2>
            {historyList.map(inv => (
              <div key={inv.id} style={{background:'white', padding:'10px', border:'1px solid #ccc', borderRadius:'4px', marginBottom:'10px'}}>
                <div style={{display:'flex', justifyContent:'space-between'}}><strong>#{inv.bill_no}</strong><span>{inv.bill_date}</span></div>
                <div style={{color:'#555'}}>{inv.client_name}</div>
                <div style={{fontWeight:'bold', marginTop:'5px'}}>₹{inv.grand_total}</div>
                <div style={{display:'flex', gap:'5px', marginTop:'10px'}}>
                  <button onClick={()=>loadBill(inv)} style={{flex:1, background:'#007bff', color:'white', border:'none', padding:'5px', cursor:'pointer'}}>Load</button>
                  <button onClick={()=>deleteBill(inv.id)} style={{flex:1, background:'#dc3545', color:'white', border:'none', padding:'5px', cursor:'pointer'}}>Delete</button>
                </div>
              </div>
            ))}
          </>
        )}
      </div>

      {/* RIGHT SIDE: PREVIEW */}
      <div className="preview-panel">
        <div className="invoice-page">
          <div className="header">
            {company.logo && <img src={company.logo} alt="Logo" style={{height:'60px', marginBottom:'10px'}} />}
            <h1 className="company-name">{company.name}</h1>
            <p className="sub-header">{company.subHeader}</p>
            <p className="address">{company.address}</p>
            <p className="address" style={{fontWeight:'bold'}}>PAN: {company.pan}</p>
          </div>

          <div className="bill-info">
            <div className="info-left"><div className="row-line"><span><strong>M/s:</strong> {billDetails.clientName}</span></div></div>
            <div className="info-right"><div className="row-line"><span><strong>Bill No:</strong> {billDetails.billNo}</span></div><div className="row-line"><span><strong>Date:</strong> {billDetails.date}</span></div></div>
          </div>

          <table className="bill-table">
            <thead><tr><th style={{width:'12%'}}>Date</th><th style={{width:'15%'}}>Truck No</th><th>Particulars</th><th style={{width:'10%'}}>Wt</th><th style={{width:'10%'}}>Rate</th><th style={{width:'15%'}}>Amount</th></tr></thead>
            <tbody>
              {items.map((item, index) => (<tr key={index}><td>{item.date}</td><td>{item.truckNo}</td><td className="text-left">{item.particulars}</td><td>{item.weight}</td><td>{item.rate}</td><td className="text-right">{item.amount||"0.00"}</td></tr>))}
              {Array.from({length:Math.max(0,5-items.length)}).map((_,i)=>(<tr key={`spacer-${i}`} style={{height:'30px'}}><td></td><td></td><td></td><td></td><td></td><td></td></tr>))}
            </tbody>
            <tfoot>
              <tr><td colSpan="5" className="text-right">Freight</td><td className="text-right">{itemTotal.toFixed(2)}</td></tr>
              <tr><td colSpan="5" className="text-right">Loading/Unloading</td><td className="text-right">{(parseFloat(charges.loading)+parseFloat(charges.unloading)).toFixed(2)}</td></tr>
              <tr><td colSpan="5" className="text-right">Other</td><td className="text-right">{(parseFloat(charges.kanta)+parseFloat(charges.other)).toFixed(2)}</td></tr>
              {gstPercent > 0 && <><tr><td colSpan="5" className="text-right">CGST ({gstPercent/2}%)</td><td className="text-right">{cgst.toFixed(2)}</td></tr><tr><td colSpan="5" className="text-right">SGST ({gstPercent/2}%)</td><td className="text-right">{sgst.toFixed(2)}</td></tr></>}
              <tr><td colSpan="5" className="text-right" style={{fontSize:'14px'}}><strong>Grand Total</strong></td><td className="text-right" style={{fontSize:'14px'}}><strong>{grandTotal.toFixed(2)}</strong></td></tr>
            </tfoot>
          </table>

          <div className="footer-section">
            <p><strong>Rupees:</strong> {amountInWords}</p>
            <div style={{display:'flex', justifyContent:'space-between', alignItems:'flex-end', marginTop:'20px'}}>
              <div className="bank-details" style={{flex:1}}><p><strong>Bank Details:</strong></p><p>Name: {company.bankName}</p><p>Branch: {company.branch}</p><p>A/C: {company.accountNo} | IFSC: {company.ifsc}</p></div>
              <div className="qr-code-section" style={{flex:1, textAlign:'center'}}>{company.upiId && <div style={{background:'white', padding:'5px', display:'inline-block', border:'1px solid #ccc'}}><QRCode value={upiString} size={80} /></div>}</div>
              <div className="signature-area" style={{flex:1, textAlign:'right'}}><p style={{marginBottom:'40px'}}>For {company.name}</p><p>Authorised Signatory</p></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;