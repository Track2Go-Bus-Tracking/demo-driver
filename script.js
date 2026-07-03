/* ============================================================
   CommutAI — Driver App
   All data below is 100% simulated in-memory (no backend/API).
   ============================================================ */

/* ---------- Fake data store ---------- */
const DRIVER = { name: "Ricardo Ramos", id: "DRV-00201", bus: "Bus 014", plate: "KRT-2291" };

const STOPS = [
  { name: "Manolo Fortich Terminal", at: 0 },
  { name: "Alae Junction", at: 20 },
  { name: "Sumilao", at: 45 },
  { name: "Libona Crossing", at: 70 },
  { name: "Agora Terminal, CDO", at: 100 },
];

const firstNames = ["Maria","Jose","Ana","Pedro","Rosa","Carlos","Liza","Mark","Grace","Nathan","Erica","Paolo","Divine","Ronnel","Kristine","Allan","Joy","Ferdinand","Angel","Renz"];
const lastNames = ["Santos","Reyes","Cruz","Bautista","Garcia","Torres","Flores","Ramos","Aquino","Mendoza","Villanueva","Castro","Gonzales","Del Rosario","Pascual"];
const destinations = ["Agora Terminal","Cogon Market","Lim Ket Kai","Centrio Mall","Sumilao","Libona Crossing"];
const passengerTypes = ["Regular","Regular","Regular","Student","Senior Citizen"];

function buildManifest(count){
  const list = [];
  for(let i=0;i<count;i++){
    list.push({
      id: "PSG-" + (2000+i),
      name: `${firstNames[Math.floor(Math.random()*firstNames.length)]} ${lastNames[Math.floor(Math.random()*lastNames.length)]}`,
      destination: destinations[Math.floor(Math.random()*destinations.length)],
      type: passengerTypes[Math.floor(Math.random()*passengerTypes.length)],
      status: Math.random() > 0.4 ? "checked" : "pending",
    });
  }
  return list;
}

const DB = {
  manifest: buildManifest(22),
  notifications: [
    { type:"info", icon:"fa-users", title:"Passenger boarding completed", text:"12 passengers boarded at Manolo Fortich Terminal.", time:"8 min ago" },
    { type:"warn", icon:"fa-road-circle-exclamation", title:"Heavy traffic ahead", text:"Congestion reported along Sayre Highway near Alae.", time:"22 min ago" },
    { type:"info", icon:"fa-flag-checkered", title:"Trip completed", text:"Your 12:40 PM trip to Cagayan de Oro was completed.", time:"1 hr ago" },
    { type:"warn", icon:"fa-clock", title:"Schedule delay", text:"Next departure delayed by 5 minutes due to terminal congestion.", time:"2 hr ago" },
  ],
  history: [
    { date:"Jul 2, 2026", route:"Manolo Fortich ⇄ Cagayan de Oro", dep:"12:40 PM", arr:"1:35 PM", passengers:38, occupancy:"84%", duration:"55 min", status:"Completed" },
    { date:"Jul 2, 2026", route:"Manolo Fortich ⇄ Cagayan de Oro", dep:"9:15 AM", arr:"10:12 AM", passengers:41, occupancy:"91%", duration:"57 min", status:"Completed" },
    { date:"Jul 1, 2026", route:"Manolo Fortich ⇄ Malaybalay", dep:"3:00 PM", arr:"4:02 PM", passengers:29, occupancy:"64%", duration:"62 min", status:"Completed" },
    { date:"Jun 30, 2026", route:"Manolo Fortich ⇄ Cagayan de Oro", dep:"7:30 AM", arr:"8:24 PM", passengers:35, occupancy:"78%", duration:"54 min", status:"Completed" },
  ],
};

let trip = {
  status: "Waiting", // Waiting | In Transit
  progress: 0,
  seconds: 0,
  distanceTotal: 28.4,
  etaTotalMin: 55,
  passengers: 0,
  seats: 45,
  capacity: 45,
  speed: 0,
  traffic: "Light",
  todaysTrips: 2,
  fuel: 82,
};
let tripInterval = null;
let idleNavInterval = null;

/* ---------- Navigation ---------- */
function goTo(screenName){
  document.querySelectorAll(".screen").forEach(s => s.classList.remove("active"));
  const target = document.querySelector(`.screen[data-screen="${screenName}"]`);
  if(target){ target.classList.add("active"); target.scrollTop = 0; }

  const tabsWithNav = ["dashboard","navigation","notifications","profile"];
  const bottomNav = document.getElementById("bottom-nav");
  bottomNav.style.display = tabsWithNav.includes(screenName) ? "flex" : "none";
  document.querySelectorAll(".nav-item").forEach(item=>{
    item.classList.toggle("active", item.dataset.nav === screenName);
  });

  if(screenName === "passengers") renderPassengerOverview();
  if(screenName === "history") renderHistory();
  if(screenName === "notifications") renderNotifications();
  if(screenName === "navigation") renderStopList();
}

function showToast(msg){
  const toast = document.getElementById("toast");
  toast.innerHTML = `<i class="fa-solid fa-circle-check"></i> ${msg}`;
  toast.classList.add("show");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(()=> toast.classList.remove("show"), 2600);
}

document.addEventListener("click", (e)=>{
  const el = e.target.closest("[data-nav]");
  if(!el || el.tagName === "FORM" || el.disabled) return;
  e.preventDefault();
  goTo(el.dataset.nav);
  if(el.dataset.toast) showToast(el.dataset.toast);
});

document.addEventListener("submit", (e)=>{
  const form = e.target.closest("form[data-nav]");
  if(!form) return;
  e.preventDefault();
  goTo(form.dataset.nav);
  if(form.dataset.toast) showToast(form.dataset.toast);
});

/* ---------- Splash → Login ---------- */
window.addEventListener("load", ()=>{
  setTimeout(()=>{ goTo("login"); }, 2200);
});

/* ---------- Dashboard render ---------- */
function renderDashboard(){
  document.getElementById("dash-passengers").textContent = trip.passengers;
  document.getElementById("dash-seats").textContent = trip.seats;
  document.getElementById("dash-fuel").textContent = Math.round(trip.fuel) + "%";
  document.getElementById("dash-trips").textContent = trip.todaysTrips;

  const pill = document.getElementById("trip-status-pill");
  pill.innerHTML = `<i class="fa-solid fa-circle blink"></i> ${trip.status}`;
  pill.className = "pill" + (trip.status === "In Transit" ? " pill-live" : "");

  const startBtn = document.getElementById("btn-start-trip");
  const endBtn = document.getElementById("btn-end-trip");
  if(trip.status === "In Transit"){
    startBtn.setAttribute("disabled", "true");
    endBtn.removeAttribute("disabled");
    endBtn.removeAttribute("data-toast");
  } else {
    startBtn.removeAttribute("disabled");
    endBtn.setAttribute("disabled", "true");
    endBtn.setAttribute("data-toast", "No active trip to end");
  }
}

/* ---------- Start trip flow ---------- */
document.getElementById("confirm-start-trip").addEventListener("click", ()=>{
  startTrip();
  goTo("activetrip");
  showToast("Trip started");
});
document.getElementById("btn-end-trip").addEventListener("click", ()=>{
  if(trip.status === "In Transit"){ endTrip(); }
});
document.getElementById("btn-end-trip-2").addEventListener("click", ()=>{
  endTrip();
  goTo("dashboard");
});

function startTrip(){
  trip.status = "In Transit";
  trip.progress = 0;
  trip.seconds = 0;
  trip.passengers = 8; // initial boarding
  trip.seats = trip.capacity - trip.passengers;
  trip.speed = 0;
  trip.traffic = "Light";
  renderDashboard();
  renderActiveTrip();

  clearInterval(tripInterval);
  tripInterval = setInterval(tickTrip, 1000);
  pushNotification("info", "fa-users", "Passenger boarding completed", `${trip.passengers} passengers boarded at ${STOPS[0].name}.`);
}

function endTrip(silentComplete){
  clearInterval(tripInterval);
  const wasProgress = trip.progress;
  const occupancyPct = Math.round((trip.passengers / trip.capacity) * 100);

  // log to trip history
  const now = new Date();
  const depTime = now.toLocaleTimeString("en-PH", { hour:"2-digit", minute:"2-digit" });
  DB.history.unshift({
    date: now.toLocaleDateString("en-PH", { month:"short", day:"numeric", year:"numeric" }),
    route: "Manolo Fortich ⇄ Cagayan de Oro",
    dep: "2:10 PM",
    arr: depTime,
    passengers: trip.passengers,
    occupancy: occupancyPct + "%",
    duration: formatTimer(trip.seconds),
    status: wasProgress >= 100 ? "Completed" : "Ended early",
  });

  trip.todaysTrips += 1;
  trip.status = "Waiting";
  trip.progress = 0;
  trip.passengers = 0;
  trip.seats = trip.capacity;
  trip.speed = 0;
  renderDashboard();

  if(!silentComplete){
    showToast("Trip ended");
  }
  pushNotification("info", "fa-flag-checkered", "Trip completed", "Your trip has been marked complete and logged to trip history.");
}

/* ---------- Active trip ticking ---------- */
function tickTrip(){
  trip.seconds += 1;
  document.getElementById("trip-timer").textContent = formatTimer(trip.seconds);

  // progress advances ~1.1% per second (~90s full demo trip)
  trip.progress = Math.min(100, trip.progress + (100/90));
  trip.speed = Math.max(0, Math.min(62, trip.speed + (Math.random()>0.5?4:-4)));
  trip.traffic = trip.speed < 20 ? "Heavy" : trip.speed < 38 ? "Moderate" : "Light";

  const distLeft = Math.max(0, trip.distanceTotal * (1 - trip.progress/100));
  const etaLeft = Math.max(0, Math.round(trip.etaTotalMin * (1 - trip.progress/100)));

  // passenger fluctuation
  if(Math.random() > 0.85 && trip.seats > 0){ trip.passengers++; trip.seats--; }
  else if(Math.random() > 0.93 && trip.passengers > 0){ trip.passengers--; trip.seats++; }

  trip.fuel = Math.max(5, trip.fuel - 0.05);

  renderActiveTrip(distLeft, etaLeft);
  renderDashboard();

  // stop-crossing events
  const crossed = STOPS.find(s => Math.abs(s.at - trip.progress) < 1.2 && s.at !== 0);
  if(crossed && !crossed._fired){
    crossed._fired = true;
    if(crossed.at < 100){
      pushNotification("info", "fa-location-dot", "Next stop approaching", `Arriving at ${crossed.name} shortly.`);
    }
  }

  if(trip.progress >= 100){
    pushNotification("info", "fa-building-shield", "Terminal arrival", "Bus has arrived at Agora Terminal, Cagayan de Oro.");
    endTrip(true);
    STOPS.forEach(s => s._fired = false);
    goTo("dashboard");
  }
}

function formatTimer(totalSeconds){
  const m = String(Math.floor(totalSeconds/60)).padStart(2,"0");
  const s = String(totalSeconds%60).padStart(2,"0");
  return `${m}:${s}`;
}

function currentStopInfo(){
  let current = STOPS[0], next = STOPS[1];
  for(let i=0;i<STOPS.length-1;i++){
    if(trip.progress >= STOPS[i].at && trip.progress < STOPS[i+1].at){
      current = STOPS[i]; next = STOPS[i+1]; break;
    }
  }
  if(trip.progress >= 100){ current = STOPS[STOPS.length-1]; next = null; }
  return { current, next };
}

function renderActiveTrip(distLeft, etaLeft){
  const { current, next } = currentStopInfo();
  document.getElementById("active-progress").style.width = trip.progress + "%";
  document.getElementById("active-location").textContent = trip.progress >= 100 ? "Arrived" : `Near ${current.name}`;
  document.getElementById("active-nextstop").textContent = next ? `Next: ${next.name}` : "Final stop";
  document.getElementById("active-eta").textContent = (etaLeft ?? Math.round(trip.etaTotalMin*(1-trip.progress/100))) + " min";
  document.getElementById("active-distance").textContent = (distLeft ?? trip.distanceTotal*(1-trip.progress/100)).toFixed(1) + " km";
  document.getElementById("active-speed").textContent = Math.round(trip.speed) + " km/h";
  document.getElementById("active-occupancy").textContent = Math.round((trip.passengers/trip.capacity)*100) + "%";
  document.getElementById("active-passengers").textContent = trip.passengers;
  document.getElementById("active-traffic").textContent = trip.traffic;

  // move bus along active-trip svg path
  const path = document.getElementById("active-path");
  const bus = document.getElementById("active-bus");
  if(path && bus){
    const len = path.getTotalLength();
    const pt = path.getPointAtLength(len * (trip.progress/100));
    bus.setAttribute("cx", pt.x);
    bus.setAttribute("cy", pt.y);
  }
}

/* ---------- Route navigation screen ---------- */
function renderStopList(){
  const wrap = document.getElementById("nav-stop-list");
  wrap.innerHTML = STOPS.map(s => {
    const state = trip.progress >= s.at && (trip.progress > s.at || s.at === 0) ? (trip.progress === s.at || (trip.progress < (STOPS[STOPS.indexOf(s)+1]?.at ?? 101)) ? "current" : "done") : "";
    const isDone = trip.progress > s.at;
    const isCurrent = !isDone && (STOPS.indexOf(s) === 0 || trip.progress >= (STOPS[STOPS.indexOf(s)-1]?.at ?? 0));
    return `
    <div class="stop-item ${isDone ? 'done' : isCurrent ? 'current' : ''}">
      <div class="stop-dot"></div>
      <div class="stop-body"><strong>${s.name}</strong><span>${s.at}% of route</span></div>
    </div>`;
  }).join("");

  document.getElementById("nav-progress-pct").textContent = Math.round(trip.progress) + "%";
  document.getElementById("nav-progress-bar").style.width = trip.progress + "%";

  const path = document.getElementById("nav-path");
  const bus = document.getElementById("nav-bus");
  if(path && bus){
    const len = path.getTotalLength();
    const pt = path.getPointAtLength(len * (trip.progress/100));
    bus.setAttribute("cx", pt.x);
    bus.setAttribute("cy", pt.y);
  }
}

/* idle animation for nav bus when no trip is active, so the screen isn't static */
let idleProgress = 0;
function tickIdleNav(){
  if(trip.status === "In Transit") return; // real trip data drives it instead
  idleProgress = (idleProgress + 1) % 100;
  const path = document.getElementById("nav-path");
  const bus = document.getElementById("nav-bus");
  if(path && bus && document.querySelector('.screen[data-screen="navigation"]').classList.contains("active")){
    const len = path.getTotalLength();
    const pt = path.getPointAtLength(len * (idleProgress/100));
    bus.setAttribute("cx", pt.x);
    bus.setAttribute("cy", pt.y);
  }
}

/* ---------- Passenger overview ---------- */
let passengerSearch = "";
function renderPassengerOverview(){
  const checkedCount = trip.passengers;
  const seniors = Math.round(checkedCount * 0.14);
  const students = Math.round(checkedCount * 0.27);
  const regular = Math.max(0, checkedCount - seniors - students);

  document.getElementById("ov-total").textContent = trip.capacity;
  document.getElementById("ov-checked").textContent = checkedCount;
  document.getElementById("ov-seats").textContent = trip.seats;
  document.getElementById("ov-occupancy").textContent = Math.round((checkedCount/trip.capacity)*100) + "%";
  document.getElementById("ov-seniors").textContent = seniors;
  document.getElementById("ov-students").textContent = students;
  document.getElementById("ov-regular").textContent = regular;

  renderPassengerList();
}

function renderPassengerList(){
  const wrap = document.getElementById("passenger-list");
  let list = DB.manifest;
  if(passengerSearch){
    list = list.filter(p => p.name.toLowerCase().includes(passengerSearch.toLowerCase()));
  }
  wrap.innerHTML = list.map(p => `
    <div class="passenger-card">
      <div class="passenger-avatar">${p.name.split(" ").map(n=>n[0]).slice(0,2).join("")}</div>
      <div class="passenger-body">
        <p class="passenger-name">${p.name}</p>
        <p class="passenger-meta">${p.type} · To ${p.destination}</p>
      </div>
      <span class="status-badge ${p.status === 'checked' ? 'status-badge--checked' : 'status-badge--pending'}">
        ${p.status === 'checked' ? 'Checked in' : 'Pending'}
      </span>
    </div>
  `).join("") || `<p style="text-align:center;font-size:12.5px;color:var(--text-muted);padding:20px 0;">No passengers found.</p>`;
}
document.getElementById("passenger-search").addEventListener("input", (e)=>{
  passengerSearch = e.target.value;
  renderPassengerList();
});

/* ---------- Notifications ---------- */
function pushNotification(type, icon, title, text){
  DB.notifications.unshift({ type, icon, title, text, time: "Just now" });
  if(DB.notifications.length > 10) DB.notifications.pop();
  refreshNavBadge();
  if(document.querySelector('.screen[data-screen="notifications"]').classList.contains("active")){
    renderNotifications();
  }
  showToast(title);
}
function renderNotifications(){
  const wrap = document.getElementById("notif-list");
  wrap.innerHTML = DB.notifications.map((n,i) => `
    <div class="notif-card" style="animation-delay:${i*50}ms">
      <div class="notif-icon notif-icon--${n.type}"><i class="fa-solid ${n.icon}"></i></div>
      <div class="notif-body">
        <p class="notif-title">${n.title}</p>
        <p class="notif-text">${n.text}</p>
        <span class="notif-time">${n.time}</span>
      </div>
    </div>
  `).join("");
}
function refreshNavBadge(){
  const badge = document.getElementById("nav-badge");
  badge.textContent = DB.notifications.length;
  badge.style.display = DB.notifications.length ? "flex" : "none";
}

const ambientNotifPool = [
  { type:"warn", icon:"fa-road-circle-exclamation", title:"Heavy traffic ahead", text:"Congestion reported along the route." },
  { type:"info", icon:"fa-clock", title:"Schedule reminder", text:"Next scheduled departure is coming up soon." },
];
function maybeAmbientNotification(){
  if(trip.status !== "In Transit" && Math.random() > 0.85){
    const n = ambientNotifPool[Math.floor(Math.random()*ambientNotifPool.length)];
    pushNotification(n.type, n.icon, n.title, n.text);
  }
}

/* ---------- Emergency report ---------- */
const emergencyModal = document.getElementById("emergency-modal");
const emergencySentModal = document.getElementById("emergency-sent-modal");
const emergencyLocations = [
  "Along Sayre Highway, Brgy. Alae, Manolo Fortich",
  "Near Sumilao Junction, Manolo Fortich",
  "Along Libona Crossing, Manolo Fortich",
  "Approaching Agora Terminal, Cagayan de Oro",
];
let pendingEmergencyType = null;

document.querySelectorAll(".emergency-tile").forEach(tile=>{
  tile.addEventListener("click", ()=>{
    pendingEmergencyType = tile.dataset.emergency;
    document.getElementById("emergency-type-label").textContent = pendingEmergencyType.toLowerCase();
    document.getElementById("emergency-detail-type").textContent = pendingEmergencyType;
    document.getElementById("emergency-detail-location").textContent = emergencyLocations[Math.floor(Math.random()*emergencyLocations.length)];
    document.getElementById("emergency-detail-time").textContent = new Date().toLocaleString("en-PH", { hour:"2-digit", minute:"2-digit", month:"short", day:"numeric" });
    document.getElementById("emergency-detail-driver").textContent = DRIVER.name;
    document.getElementById("emergency-detail-bus").textContent = DRIVER.bus;
    emergencyModal.classList.add("show");
  });
});
document.getElementById("emergency-cancel").addEventListener("click", ()=> emergencyModal.classList.remove("show"));
document.getElementById("emergency-confirm").addEventListener("click", ()=>{
  emergencyModal.classList.remove("show");
  setTimeout(()=> emergencySentModal.classList.add("show"), 300);
  pushNotification("danger", "fa-triangle-exclamation", "Emergency reported", `${pendingEmergencyType} reported to Terminal Administrator.`);
});
document.getElementById("emergency-close").addEventListener("click", ()=>{
  emergencySentModal.classList.remove("show");
});

/* ---------- Trip history ---------- */
let historySearch = "";
let historyFilter = "all";
function renderHistory(){
  const wrap = document.getElementById("history-list");
  let list = DB.history;
  if(historySearch) list = list.filter(h => h.route.toLowerCase().includes(historySearch.toLowerCase()));
  if(historyFilter === "today") list = list.filter(h => h.date === DB.history[0]?.date);
  // "week" filter: simplistic — show all (demo dataset only spans a few days)
  wrap.innerHTML = list.map(h => `
    <div class="history-card">
      <div class="history-top">
        <span class="history-route">${h.route}</span>
        <span class="history-status">${h.status}</span>
      </div>
      <div class="history-meta">
        <span><i class="fa-solid fa-calendar"></i> ${h.date}</span>
        <span><i class="fa-solid fa-clock"></i> ${h.dep} – ${h.arr}</span>
      </div>
      <div class="history-stats">
        <span>Passengers <strong>${h.passengers}</strong></span>
        <span>Occupancy <strong>${h.occupancy}</strong></span>
        <span>Duration <strong>${h.duration}</strong></span>
      </div>
    </div>
  `).join("") || `<p style="text-align:center;font-size:12.5px;color:var(--text-muted);padding:20px 0;">No trips found.</p>`;
}
document.getElementById("history-search").addEventListener("input", (e)=>{
  historySearch = e.target.value;
  renderHistory();
});
document.querySelectorAll("[data-hfilter]").forEach(chip=>{
  chip.addEventListener("click", ()=>{
    document.querySelectorAll("[data-hfilter]").forEach(c=>c.classList.remove("active"));
    chip.classList.add("active");
    historyFilter = chip.dataset.hfilter;
    renderHistory();
  });
});

/* ---------- Dark mode ---------- */
const darkToggle = document.getElementById("dark-toggle");
darkToggle.addEventListener("change", ()=>{
  document.getElementById("app").dataset.theme = darkToggle.checked ? "dark" : "light";
});

/* ---------- Font size ---------- */
document.getElementById("font-size-select").addEventListener("change", (e)=>{
  document.documentElement.style.setProperty("--base-font-size", e.target.value + "px");
  showToast("Font size updated");
});

/* ---------- Init ---------- */
function init(){
  renderDashboard();
  renderNotifications();
  refreshNavBadge();
  renderStopList();
  document.getElementById("bottom-nav").style.display = "none"; // hidden until dashboard

  setInterval(tickIdleNav, 200);
  setInterval(maybeAmbientNotification, 9000);
  setInterval(()=>{ if(trip.status === "Waiting"){ trip.fuel = Math.max(5, trip.fuel - 0.01); renderDashboard(); } }, 5000);
}
init();
