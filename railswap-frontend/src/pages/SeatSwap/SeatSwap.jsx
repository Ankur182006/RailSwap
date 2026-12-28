import { useEffect, useMemo, useState } from "react";
import api from "../../services/api";
import "./SeatSwap.css";

const dateValue = (value) => { if (!value) return "—"; const d = new Date(value); return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }); };
const berthLabel = (value) => String(value || "Not specified").replaceAll("_", " ").toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
const journeyLabel = (j) => `${j.trainNumber} · ${j.trainName} — ${dateValue(j.journeyDate)} — ${j.coach || "Coach?"}/${j.seatNumber || "Seat?"}`;
const getId = (v) => String(v?._id || v || "");

export default function SeatSwap() {
  const [journeys, setJourneys] = useState([]);
  const [dashboard, setDashboard] = useState({ requests: [], receivedProposals: [], sentProposals: [], completedSwaps: [] });
  const [activeTab, setActiveTab] = useState("search");
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [results, setResults] = useState([]);
  const [search, setSearch] = useState({ train: "", journeyDate: "" });
  const [post, setPost] = useState({ journeyId: "", preferredBerthType: "ANY" });
  const [proposalTarget, setProposalTarget] = useState(null);
  const [proposal, setProposal] = useState({ journeyId: "", message: "" });
  const [reportTarget, setReportTarget] = useState(null);
  const [report, setReport] = useState({ reason: "fake_request", details: "" });
  const [confirmTarget, setConfirmTarget] = useState(null);

  const eligibleJourneys = useMemo(() => journeys.filter(j =>
    j.status === "active" &&
    j.exchangeAllowed === true &&
    j.pnrVerified === true &&
    j.pnrReviewStatus === "approved" &&
    j.seatSwapMatched !== true &&
    !(j.seatLockedUntil && new Date(j.seatLockedUntil) > new Date()) &&
    new Date(j.journeyDate).getTime() >= new Date(new Date().toDateString()).getTime()
  ), [journeys]);

  const load = async () => {
    setLoading(true); setError("");
    try {
      const [j, d] = await Promise.all([api.getMyJourneys(), api.getSeatSwapDashboard()]);
      setJourneys(j?.journeys || []);
      setDashboard({ requests: d?.requests || [], receivedProposals: d?.receivedProposals || [], sentProposals: d?.sentProposals || [], completedSwaps: d?.completedSwaps || [] });
    } catch (e) { setError(e.message || "SeatSwap data load nahi ho paya."); }
    finally { setLoading(false); }
  };
  useEffect(() => {
    void load();
    const refresh = () => {
      if (document.visibilityState === "visible") void load();
    };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 15000);
    return () => {
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
      window.clearInterval(timer);
    };
  }, []);

  const runSearch = async (e) => {
    e?.preventDefault();
    if (!search.train.trim() || !search.journeyDate) { setError("Train number/name aur journey date enter karein."); return; }
    setSearching(true); setError(""); setNotice("");
    try {
      const params = Object.fromEntries(Object.entries(search).filter(([, v]) => String(v).trim()));
      const data = await api.searchSeatSwapRequests(params);
      setResults(data.requests || []);
    } catch (e) { setResults([]); setError(e.message || "Search failed."); }
    finally { setSearching(false); }
  };

  const publish = async (e) => {
    e.preventDefault();
    if (!post.journeyId) { setError("Pehle apni saved journey select karein."); return; }
    setSaving(true); setError(""); setNotice("");
    try {
      const data = await api.createSeatSwapRequest(post);
      setNotice(`${data.request?.requestCode || "SeatSwap request"} created as draft. Push it from My Swaps when ready.`);
      setPost({ journeyId: "", preferredBerthType: "ANY" });
      await load(); setActiveTab("mine");
    } catch (e) { setError(e.message || "Request publish nahi hui."); }
    finally { setSaving(false); }
  };

  const matchingJourneys = (request) => eligibleJourneys.filter(j =>
    String(j.trainNumber).trim().toLowerCase() === String(request.trainNumber).trim().toLowerCase() &&
    new Date(j.journeyDate).toISOString().slice(0, 10) === new Date(request.journeyDate).toISOString().slice(0, 10) &&
    j.seatClass === request.seatClass &&
    (!request.preferredBerthType || request.preferredBerthType === "ANY" || j.berthType === request.preferredBerthType) &&
    (!request.preferredCoach || String(j.coach).toLowerCase() === String(request.preferredCoach).toLowerCase())
  );

  const sendProposal = async (e) => {
    e.preventDefault();
    if (!proposalTarget || !proposal.journeyId) { setError("Proposal bhejne ke liye apni matching journey select karein."); return; }
    setSaving(true); setError(""); setNotice("");
    try {
      await api.createSwapProposal({ requestId: proposalTarget._id, proposerJourneyId: proposal.journeyId, message: proposal.message });
      setNotice("Swap proposal successfully sent.");
      setProposalTarget(null); setProposal({ journeyId: "", message: "" });
      await load();
    } catch (e) { setError(e.message || "Proposal send nahi hua."); }
    finally { setSaving(false); }
  };

  const respond = async (proposalId, action) => {
    setSaving(true); setError(""); setNotice("");
    try {
      const result = await api.respondToSwapProposal(proposalId, action);
      setNotice(result.message || `Proposal ${action}ed.`);
      setConfirmTarget(null); await load();
    } catch (e) { setError(e.message || "Proposal update nahi ho paya."); }
    finally { setSaving(false); }
  };

  const completeSwap = async (proposalId) => {
    setSaving(true); setError("");
    try { const result = await api.completeSeatSwap(proposalId); setNotice(result.message || "Swap marked completed."); await load(); }
    catch (e) { setError(e.message || "Unable to mark swap completed."); }
    finally { setSaving(false); }
  };

  const pushRequest = async (requestId) => {
    setSaving(true); setError(""); setNotice("");
    try {
      const result = await api.pushSeatSwapRequest(requestId);
      setNotice(result.message || "Request pushed and published.");
      setConfirmTarget(null);
      await load();
    } catch (e) { setError(e.message || "Request publish nahi hui."); }
    finally { setSaving(false); }
  };

  const cancelRequest = async (requestId) => {
    setSaving(true); setError("");
    try { await api.cancelSeatSwapRequest(requestId); setNotice("SeatSwap request cancelled."); setConfirmTarget(null); await load(); }
    catch (e) { setError(e.message || "Request cancel nahi hui."); }
    finally { setSaving(false); }
  };

  const submitReport = async (e) => {
    e.preventDefault(); setSaving(true); setError("");
    try {
      await api.reportSeatSwapUser({ reportedUserId: getId(reportTarget.owner), requestId: reportTarget._id, reason: report.reason, details: report.details });
      setNotice("Report submitted to the RailSwap moderation team."); setReportTarget(null); setReport({ reason: "fake_request", details: "" });
    } catch (e) { setError(e.message || "Report submit nahi hua."); }
    finally { setSaving(false); }
  };

  const tabs = [["search", "Find a Swap"], ["post", "Offer My Seat"], ["mine", "My Swaps"]];
  const statusPill = (status) => <span className={`ss-status ss-${status}`}>{String(status || "active").replaceAll("_", " ")}</span>;
  const requestCard = (r, showOwner = false) => (
    <article className="ss-request-card" key={r._id}>
      <div className="ss-card-top"><div><span className="ss-code">{r.requestCode || "SEATSWAP"}</span><h3>{r.trainName} <small>({r.trainNumber})</small></h3></div>{statusPill(r.status)}</div>
      <div className="ss-route"><div><small>BOARDING</small><strong>{r.boardingStation}</strong></div><span>→</span><div><small>DESTINATION</small><strong>{r.destinationStation}</strong></div></div>
      <div className="ss-detail-grid"><div><small>Journey date</small><strong>{dateValue(r.journeyDate)}</strong></div><div><small>Coach / Seat</small><strong>{r.coachNumber} / {r.seatNumber}</strong></div><div><small>Coach type</small><strong>{r.seatClass || "—"}</strong></div><div><small>Current berth</small><strong>{berthLabel(r.berthType)}</strong></div><div><small>Preferred berth</small><strong>{berthLabel(r.preferredBerthType)}</strong></div></div>
      {r.message && <p className="ss-message">{r.message}</p>}
      {showOwner && <p className="ss-owner">Posted by {r.owner?.name || "RailSwap passenger"}</p>}
      <div className="ss-card-actions">
        {showOwner && <button className="ss-btn ss-btn-primary" onClick={() => { setProposalTarget(r); setProposal({ journeyId: "", message: "" }); setError(""); }}>Send swap proposal</button>}
        {showOwner && <button className="ss-btn ss-btn-quiet" onClick={() => { setReportTarget(r); setError(""); }}>Report user</button>}
        {!showOwner && r.status === "draft" && <><button className="ss-btn ss-btn-primary" disabled={saving} onClick={() => setConfirmTarget({ type: "push", request: r })}>Push Request</button><button className="ss-btn ss-btn-danger" disabled={saving} onClick={() => setConfirmTarget({ type: "cancel", request: r })}>Cancel Request</button></>}
        {!showOwner && r.status === "active" && <button className="ss-btn ss-btn-danger" disabled={saving} onClick={() => setConfirmTarget({ type: "cancel", request: r })}>Cancel Request</button>}
      </div>
    </article>
  );

  const proposalCard = (p, receivedView) => {
    const journey = p.proposerJourney || {}; const target = p.request || {};
    return <article className="ss-request-card" key={p._id}>
      <div className="ss-card-top"><div><span className="ss-code">{p.swapCode || "PROPOSAL"}</span><h3>{target.trainName || p.trainName} <small>({target.trainNumber || p.trainNumber})</small></h3></div>{statusPill(p.status)}</div>
      <div className="ss-route"><div><small>FROM</small><strong>{journey.fromStation || p.boardingStation}</strong></div><span>→</span><div><small>TO</small><strong>{journey.toStation || p.destinationStation}</strong></div></div>
      <div className="ss-detail-grid"><div><small>Journey date</small><strong>{dateValue(p.journeyDate)}</strong></div><div><small>Coach / Seat</small><strong>{journey.coach || p.coachNumber} / {journey.seatNumber || p.seatNumber}</strong></div><div><small>Berth</small><strong>{berthLabel(journey.berthType || p.berthType)}</strong></div><div><small>{receivedView ? "Proposed by" : "Request owner"}</small><strong>{receivedView ? p.requester?.name : p.requestOwner?.name}</strong></div></div>
      {p.swapCode && <p className="ss-message"><strong>Swap ID:</strong> {p.swapCode}</p>}
      {p.status === "accepted" && <p className="ss-message">Completion confirmations: You {((receivedView ? p.requestOwnerCompletedAt : p.requesterCompletedAt) ? "confirmed" : "pending")} · Other passenger {((receivedView ? p.requesterCompletedAt : p.requestOwnerCompletedAt) ? "confirmed" : "pending")}</p>}
      {p.message && <p className="ss-message">{p.message}</p>}
      {receivedView && p.status === "pending" && <div className="ss-card-actions"><button className="ss-btn ss-btn-primary" disabled={saving} onClick={() => setConfirmTarget({ type: "accept", proposal: p })}>Accept proposal</button><button className="ss-btn ss-btn-danger" disabled={saving} onClick={() => setConfirmTarget({ type: "reject", proposal: p })}>Reject</button></div>}
      {p.status === "accepted" && <div className="ss-card-actions"><button className="ss-btn ss-btn-primary" disabled={saving || (receivedView ? Boolean(p.requestOwnerCompletedAt) : Boolean(p.requesterCompletedAt))} onClick={() => setConfirmTarget({ type: "complete", proposal: p })}>{(receivedView ? p.requestOwnerCompletedAt : p.requesterCompletedAt) ? "Completion confirmed" : "Confirm coordination completed"}</button></div>}
    </article>;
  };

  return <main className="ss-page">
    <section className="ss-hero"><div><span className="ss-eyebrow">RAILSWAP · TRAVELLER COORDINATION</span><h1>Make your seat swap simple.</h1><p>Find another passenger on your train, send a swap proposal, and manage everything from My Swaps.</p><div className="ss-hero-actions"><button className="ss-btn ss-btn-primary" onClick={() => setActiveTab("post")}>Offer My Seat</button><button className="ss-btn ss-btn-outline" onClick={() => setActiveTab("search")}>Find a Swap</button></div></div><div className="ss-hero-mark" aria-hidden="true"><div className="ss-ticket"><span>RAILSWAP</span><strong>SEAT ↔ SEAT</strong><small>Journey coordination</small></div></div></section>
    {error && <div className="ss-alert ss-alert-error" role="alert">{error}<button onClick={() => setError("")}>×</button></div>}
    {notice && <div className="ss-alert ss-alert-success" role="status">{notice}<button onClick={() => setNotice("")}>×</button></div>}
    <div className="ss-stats"><div><small>Active requests</small><strong>{dashboard.requests.filter(r => r.status === "active").length}</strong></div><div><small>Pending proposals</small><strong>{dashboard.receivedProposals.filter(p => p.status === "pending").length}</strong></div><div><small>Completed swaps</small><strong>{dashboard.completedSwaps.length}</strong></div></div>
    <nav className="ss-tabs" aria-label="SeatSwap sections">{tabs.map(([id, label]) => <button key={id} className={activeTab === id ? "active" : ""} onClick={() => { setActiveTab(id); setError(""); }}>{label}{id === "mine" && dashboard.receivedProposals.filter(p => p.status === "pending").length > 0 && <b>{dashboard.receivedProposals.filter(p => p.status === "pending").length}</b>}</button>)}</nav>
    {loading ? <div className="ss-loading"><span className="ss-spinner"></span>Loading SeatSwap data…</div> : <>
      {activeTab === "search" && <section className="ss-panel"><div className="ss-heading"><div><span className="ss-eyebrow">DISCOVER</span><h2>Find passengers to swap with</h2><p>Enter your train and journey date to see matching swap requests.</p></div></div>
        <form className="ss-search-form" onSubmit={runSearch}>
          <label>Train number or train name<input value={search.train} onChange={e => setSearch({ ...search, train: e.target.value })} placeholder="Enter train number or name" required /></label>
          <label>Journey date<input type="date" min={new Date().toISOString().slice(0, 10)} value={search.journeyDate} onChange={e => setSearch({ ...search, journeyDate: e.target.value })} required /></label>
          <button className="ss-btn ss-btn-primary ss-search-button" disabled={searching}>{searching ? "Searching…" : "Search"}</button>
        </form>
        <div className="ss-results-heading"><h3>Search results</h3><span>{results.length} request{results.length === 1 ? "" : "s"}</span></div>
        {searching ? <div className="ss-loading"><span className="ss-spinner"></span>Searching requests…</div> : results.length ? <div className="ss-card-grid">{results.map(r => requestCard(r, true))}</div> : <div className="ss-empty"><strong>No matching requests yet</strong><p>Enter a train and journey date, then search. Matching active requests will appear here.</p></div>}
      </section>}
      {activeTab === "post" && <section className="ss-panel ss-form-panel"><div className="ss-heading"><div><span className="ss-eyebrow">PUBLISH</span><h2>Offer your seat</h2><p>Select a saved journey to make your seat available for a swap. Manual journeys are marked unverified.</p></div></div>
        <form className="ss-post-form" onSubmit={publish}>
          <label className="ss-wide">Your journey<select required value={post.journeyId} onChange={e => setPost({ ...post, journeyId: e.target.value })}><option value="">Select your journey</option>{eligibleJourneys.map(j => <option key={j._id} value={j._id}>{journeyLabel(j)}</option>)}</select></label>
          {post.journeyId && (() => { const j = eligibleJourneys.find(x => x._id === post.journeyId); return j ? <div className="ss-journey-preview ss-wide"><strong>{j.trainName} ({j.trainNumber})</strong><span>{j.fromStation} → {j.toStation} · {dateValue(j.journeyDate)}</span><span>{j.coach}/{j.seatNumber} · {berthLabel(j.berthType)} · Class {j.seatClass}</span></div> : null; })()}
          <button className="ss-btn ss-btn-primary" disabled={saving || !eligibleJourneys.length}>{saving ? "Creating…" : "Create Request"}</button>
          {!eligibleJourneys.length && <p className="ss-help ss-wide">No eligible journeys found. Add your journey details first.</p>}
        </form>
      </section>}
      {activeTab === "mine" && <section className="ss-panel">
        <div className="ss-heading"><div><span className="ss-eyebrow">YOUR ACTIVITY</span><h2>My Swaps</h2><p>All your requests and proposals in one place.</p></div></div>
        <div className="ss-my-swaps-section"><h3>My requests</h3>{dashboard.requests.filter(r => ["draft", "active", "matched", "completed", "expired"].includes(r.status)).length ? <div className="ss-card-grid">{dashboard.requests.filter(r => ["draft", "active", "matched", "completed", "expired"].includes(r.status)).map(r => requestCard(r, false))}</div> : <div className="ss-empty"><strong>No requests yet</strong><p>Offer your seat to start a swap.</p><button className="ss-btn ss-btn-primary" onClick={() => setActiveTab("post")}>Offer My Seat</button></div>}</div>
        <div className="ss-my-swaps-section"><h3>Cancelled Requests</h3>{dashboard.requests.filter(r => r.status === "cancelled").length ? <div className="ss-card-grid">{dashboard.requests.filter(r => r.status === "cancelled").map(r => requestCard(r, false))}</div> : <div className="ss-empty"><strong>No cancelled requests</strong><p>Requests you cancel will be listed here for your reference.</p></div>}</div>
        <div className="ss-my-swaps-section"><h3>Received proposals</h3>{dashboard.receivedProposals.length ? <div className="ss-card-grid">{dashboard.receivedProposals.map(p => proposalCard(p, true))}</div> : <div className="ss-empty"><strong>No proposals received</strong></div>}</div>
        <div className="ss-my-swaps-section"><h3>Sent proposals</h3>{dashboard.sentProposals.length ? <div className="ss-card-grid">{dashboard.sentProposals.map(p => proposalCard(p, false))}</div> : <div className="ss-empty"><strong>No proposals sent</strong></div>}</div>
        <div className="ss-my-swaps-section"><h3>Completed swaps</h3>{dashboard.completedSwaps.length ? <div className="ss-card-grid">{dashboard.completedSwaps.map(p => proposalCard(p, false))}</div> : <div className="ss-empty"><strong>No completed swaps</strong></div>}</div>
      </section>}
    </>}
    {proposalTarget && <div className="ss-modal-backdrop" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) setProposalTarget(null); }}><section className="ss-modal" role="dialog" aria-modal="true" aria-labelledby="ss-proposal-title"><button className="ss-modal-close" onClick={() => setProposalTarget(null)} aria-label="Close">×</button><span className="ss-eyebrow">NEW PROPOSAL</span><h2 id="ss-proposal-title">Send swap proposal</h2><p>Choose your journey for {proposalTarget.trainName} ({proposalTarget.trainNumber}) on {dateValue(proposalTarget.journeyDate)}.</p><form onSubmit={sendProposal} className="ss-modal-form"><label>Your matching journey<select required value={proposal.journeyId} onChange={e => setProposal({ ...proposal, journeyId: e.target.value })}><option value="">Select a journey</option>{matchingJourneys(proposalTarget).map(j => <option key={j._id} value={j._id}>{journeyLabel(j)} · {berthLabel(j.berthType)}</option>)}</select></label>{proposal.journeyId && (() => { const j = eligibleJourneys.find(x => x._id === proposal.journeyId); return j ? <div className="ss-journey-preview"><strong>{j.trainName} ({j.trainNumber})</strong><span>{dateValue(j.journeyDate)} · {j.fromStation} → {j.toStation}</span><span>{j.coach}/{j.seatNumber} · {berthLabel(j.berthType)} · Class {j.seatClass}</span></div> : null; })()}{!matchingJourneys(proposalTarget).length && <p className="ss-help">No saved journey matches this train and date.</p>} <button className="ss-btn ss-btn-primary" disabled={saving || !matchingJourneys(proposalTarget).length}>{saving ? "Sending…" : "Send proposal"}</button></form></section></div>}
    {reportTarget && <div className="ss-modal-backdrop"><section className="ss-modal" role="dialog" aria-modal="true" aria-labelledby="ss-report-title"><button className="ss-modal-close" onClick={() => setReportTarget(null)}>×</button><span className="ss-eyebrow">PASSENGER SAFETY</span><h2 id="ss-report-title">Report this request</h2><form className="ss-modal-form" onSubmit={submitReport}><label>Reason<select value={report.reason} onChange={e => setReport({ ...report, reason: e.target.value })}><option value="fake_request">Fake request</option><option value="suspicious_activity">Suspicious activity</option><option value="incorrect_details">Incorrect details</option><option value="harassment">Harassment</option><option value="other">Other</option></select></label> <button className="ss-btn ss-btn-primary" disabled={saving}>Submit report</button></form></section></div>}
    {confirmTarget && <div className="ss-modal-backdrop"><section className="ss-modal ss-confirm" role="dialog" aria-modal="true"><span className="ss-eyebrow">CONFIRM ACTION</span><h2>{confirmTarget.type === "accept" ? "Accept this proposal?" : confirmTarget.type === "reject" ? "Reject this proposal?" : confirmTarget.type === "complete" ? "Mark swap completed?" : confirmTarget.type === "push" ? "Push this request live?" : "Cancel this request?"}</h2><p>{confirmTarget.type === "accept" ? "Accepting will mark this SeatSwap request as matched and close all other pending proposals. It does not change an official railway reservation." : confirmTarget.type === "reject" ? "The proposal will be declined and the proposer will be notified." : confirmTarget.type === "complete" ? "Your confirmation will be recorded. The swap becomes completed only after both passengers confirm. It does not update railway records." : confirmTarget.type === "push" ? "This request will become visible to other passengers in Find a Swap." : "This request will be removed from public search. It will remain visible under Cancelled Requests."}</p><div className="ss-modal-actions"><button className="ss-btn ss-btn-quiet" onClick={() => setConfirmTarget(null)} disabled={saving}>Go back</button><button className="ss-btn ss-btn-primary" disabled={saving} onClick={() => confirmTarget.type === "accept" || confirmTarget.type === "reject" ? respond(confirmTarget.proposal._id, confirmTarget.type) : confirmTarget.type === "complete" ? completeSwap(confirmTarget.proposal._id) : confirmTarget.type === "push" ? pushRequest(confirmTarget.request._id) : cancelRequest(confirmTarget.request?._id || confirmTarget._id)}>{saving ? "Please wait…" : "Confirm"}</button></div></section></div>}
    <p className="ss-legal-note"><strong>Important:</strong> RailSwap records and coordinates passenger interest only. Accepting a proposal does not amend an official Indian Railways reservation or guarantee a berth transfer. Follow current railway rules and obtain any required authorization from railway staff. PNRs, phone numbers and private passenger details are never shown in public search results.</p>
  </main>;
}
