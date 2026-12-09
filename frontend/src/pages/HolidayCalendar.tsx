import { useMemo, useState } from "react";
import { Link } from "react-router-dom";

type Holiday = { date: string; name: string; category: "National" | "Gazetted"; note?: string };
const holidays: Holiday[] = [
  { date:"2027-01-26", name:"Republic Day", category:"National" },
  { date:"2027-03-10", name:"Id-ul-Fitr", category:"Gazetted", note:"Subject to moon sighting" },
  { date:"2027-03-23", name:"Holi", category:"Gazetted" },
  { date:"2027-03-26", name:"Good Friday", category:"Gazetted" },
  { date:"2027-04-15", name:"Ram Navami", category:"Gazetted" },
  { date:"2027-04-19", name:"Mahavir Jayanti", category:"Gazetted" },
  { date:"2027-05-17", name:"Id-ul-Zuha (Bakrid)", category:"Gazetted", note:"Subject to moon sighting" },
  { date:"2027-05-20", name:"Buddha Purnima", category:"Gazetted" },
  { date:"2027-06-16", name:"Muharram", category:"Gazetted", note:"Subject to moon sighting" },
  { date:"2027-08-15", name:"Independence Day", category:"National" },
  { date:"2027-08-25", name:"Janmashtami (Vaishnav)", category:"Gazetted" },
  { date:"2027-10-02", name:"Mahatma Gandhi Jayanti", category:"National" },
  { date:"2027-10-09", name:"Dussehra (Vijaya Dashami)", category:"Gazetted" },
  { date:"2027-10-29", name:"Diwali (Deepavali)", category:"Gazetted" },
  { date:"2027-11-14", name:"Guru Nanak Jayanti", category:"Gazetted" },
  { date:"2027-12-25", name:"Christmas Day", category:"Gazetted" },
];
const monthNames = ["January","February","March","April","May","June","July","August","September","October","November","December"];
const iso = (year:number, month:number, day:number) => year + "-" + String(month+1).padStart(2,"0") + "-" + String(day).padStart(2,"0");
export function HolidayCalendar() {
  const [month, setMonth] = useState(0);
  const [year] = useState(2027);
  const monthHolidays = useMemo(() => holidays.filter(h => Number(h.date.slice(5,7)) === month+1), [month]);
  const firstDay = new Date(year, month, 1).getDay();
  const days = new Date(year, month+1, 0).getDate();
  const today = new Date();
  return <div className="gov-calendar-page">
    <div className="gov-calendar-hero"><div><span className="section-kicker">JAN SAMADHAN · PUBLIC INFORMATION</span><h2>India Government <span>Holiday Calendar</span></h2><p>Plan ahead with the 2027 Central Government gazetted holiday list.</p><div className="gov-calendar-tags"><span>🇮🇳 2027 calendar</span><span>Official DoPT schedule</span><span>Month-wise view</span></div></div><div className="gov-calendar-year">2027<small>HOLIDAY PLANNER</small></div></div>
    <div className="gov-calendar-grid">
      <section className="gov-calendar-card">
        <div className="gov-month-head"><button onClick={()=>setMonth(m=>Math.max(0,m-1))} disabled={month===0}>←</button><div><strong>{monthNames[month]} {year}</strong><small>{monthHolidays.length} listed holidays</small></div><button onClick={()=>setMonth(m=>Math.min(11,m+1))} disabled={month===11}>→</button></div>
        <div className="gov-weekdays">{["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map(d=><span key={d}>{d}</span>)}</div>
        <div className="gov-days">{Array.from({length:firstDay},(_,i)=><span className="gov-day blank" key={"b"+i}/>)}{Array.from({length:days},(_,i)=>{const day=i+1;const event=holidays.find(h=>h.date===iso(year,month,day));return <div key={day} className={"gov-day "+(event?"has-holiday ":"")+(today.getFullYear()===year&&today.getMonth()===month&&today.getDate()===day?"is-today":"")} title={event?.name}><b>{day}</b>{event&&<i/>}</div>})}</div>
        <div className="gov-calendar-legend"><span><i className="national-dot"/> National holiday</span><span><i className="gazetted-dot"/> Gazetted holiday</span></div>
      </section>
      <aside className="gov-calendar-card gov-holiday-list"><div className="gov-list-head"><div><span className="section-kicker">THIS MONTH</span><h3>{monthNames[month]} holidays</h3></div><span>{monthHolidays.length}</span></div>{monthHolidays.length?monthHolidays.map(h=><div className="gov-holiday-row" key={h.date}><div className="gov-date-tile"><b>{Number(h.date.slice(8,10))}</b><small>{monthNames[month].slice(0,3).toUpperCase()}</small></div><div><strong>{h.name}</strong><small>{new Date(h.date+"T12:00:00").toLocaleDateString("en-IN",{weekday:"long"})}{h.note?" · "+h.note:""}</small></div><i className={h.category==="National"?"national-pill":"gazetted-pill"}>{h.category}</i></div>):<p className="gov-no-holiday">No gazetted holiday listed for this month.</p>}</aside>
    </div>
    <div className="gov-calendar-note"><b>Important:</b> This is a reference calendar based on the Department of Personnel &amp; Training (DoPT) 2027 holiday memorandum. State, local and individual office holiday lists can differ; some dates may change with moon sighting. Always confirm with your department's circular. <a href="https://surveyofindia.gov.in/UserFiles/files/List%20of%20Holidays-2027.pdf" target="_blank" rel="noreferrer">View an official 2027 office holiday list ↗</a></div>
    <div className="gov-calendar-bottom"><span>Need to report a local public-service issue?</span><Link to="/submit">Report an issue →</Link></div>
  </div>;
}
