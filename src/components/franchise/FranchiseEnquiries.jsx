import { useState, useEffect, useRef } from "react";
import { Table, Modal, Button } from "react-bootstrap";
import { FaSearch, FaTimes, FaFilter, FaEye } from "react-icons/fa";
import { LuChevronDown, LuX, LuStore, LuPhone, LuMapPin, LuClock, LuCalendarDays } from "react-icons/lu";
import GlobalPagination from "../common/GlobalPagination";
import * as franchiseService from "../../services/franchiseService";
import toast from "react-hot-toast";

// ── Helpers ───────────────────────────────────────────────────────────────────
const fmtDate = (iso) => {
  if (!iso) return "—";
  const d = new Date(iso);
  return `${String(d.getDate()).padStart(2, "0")}-${String(d.getMonth() + 1).padStart(2, "0")}-${d.getFullYear()}`;
};
const fmtDateTime = (iso) => {
  if (!iso) return "—";
  const d = new Date(iso);
  return `${String(d.getDate()).padStart(2, "0")}-${String(d.getMonth() + 1).padStart(2, "0")}-${d.getFullYear()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

// ── Status config ─────────────────────────────────────────────────────────────
const STATUSES = [
  { value: "new",        label: "New",        color: "#2563eb", bg: "#eff6ff", border: "#bfdbfe" },
  { value: "reviewing",  label: "Reviewing",  color: "#d97706", bg: "#fffbeb", border: "#fde68a" },
  { value: "contacted",  label: "Contacted",  color: "#7c3aed", bg: "#f5f3ff", border: "#ddd6fe" },
  { value: "closed",     label: "Closed",     color: "#6b7280", bg: "#f3f4f6", border: "#e5e7eb" },
];
const statusOf = (v) => STATUSES.find((s) => s.value === v) || STATUSES[0];

const STATUS_FILTER_OPTIONS = [
  { value: "",           label: "All Statuses" },
  { value: "new",        label: "New" },
  { value: "reviewing",  label: "Reviewing" },
  { value: "contacted",  label: "Contacted" },
  { value: "closed",     label: "Closed" },
];

// ── Reusable UI atoms ─────────────────────────────────────────────────────────
function TH({ children }) {
  return (
    <th style={{ background: "#1E8E3E", color: "#fff", fontWeight: 600, fontSize: "13px", padding: "14px 16px", whiteSpace: "nowrap", borderBottom: "2px solid #166C31", letterSpacing: "0.3px" }}>
      {children}
    </th>
  );
}
function TD({ children, style }) {
  return <td style={{ padding: "12px 16px", verticalAlign: "middle", fontSize: "13px", ...style }}>{children}</td>;
}
function TR({ children, index }) {
  return (
    <tr
      style={{ borderBottom: "1px solid #edf1ee", background: index % 2 === 0 ? "#fff" : "#fafcfa", transition: "background 0.2s" }}
      onMouseEnter={(e) => (e.currentTarget.style.background = "#f0f9f3")}
      onMouseLeave={(e) => (e.currentTarget.style.background = index % 2 === 0 ? "#fff" : "#fafcfa")}
    >
      {children}
    </tr>
  );
}

function Badge({ label, bg, color, border }) {
  return (
    <span style={{ background: bg, color, border: `1px solid ${border}`, borderRadius: "20px", padding: "3px 11px", fontSize: "11px", fontWeight: 700, textTransform: "capitalize" }}>
      {label}
    </span>
  );
}
function StatusBadge({ status }) {
  const s = statusOf(status);
  return <Badge label={s.label} bg={s.bg} color={s.color} border={s.border} />;
}

function SearchBar({ value, onChange, placeholder = "Search name, phone, city…" }) {
  return (
    <div style={{ position: "relative", minWidth: "220px", flex: "1 1 220px", maxWidth: "360px" }}>
      <FaSearch style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)", color: "#aaa", fontSize: "12px" }} />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        style={{ height: "40px", width: "100%", border: "1px solid #e5e5e5", borderRadius: "10px", padding: "0 36px 0 34px", fontSize: "13px", outline: "none", color: "#111827" }}
      />
      {value && (
        <FaTimes onClick={() => onChange("")} style={{ position: "absolute", right: "10px", top: "50%", transform: "translateY(-50%)", color: "#aaa", fontSize: "12px", cursor: "pointer" }} />
      )}
    </div>
  );
}

function FilterDropdown({ value, onChange, options, placeholder }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    const h = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);
  const selected = options.find((o) => o.value === value);
  const accent = "#1E8E3E";
  return (
    <div ref={ref} style={{ position: "relative" }}>
      <button
        onClick={() => setOpen((p) => !p)}
        style={{ height: "40px", border: `1px solid ${value ? accent : "#e5e5e5"}`, borderRadius: "10px", padding: "0 12px", background: value ? `${accent}12` : "#fff", cursor: "pointer", display: "flex", alignItems: "center", gap: "6px", minWidth: "150px", fontWeight: 600, fontSize: "12.5px", color: value ? accent : "#6b7280", whiteSpace: "nowrap" }}
      >
        <FaFilter style={{ fontSize: "11px", color: value ? accent : "#aaa" }} />
        {selected?.label || placeholder}
        {value
          ? <LuX style={{ marginLeft: "auto", fontSize: "13px" }} onClick={(e) => { e.stopPropagation(); onChange(""); }} />
          : <LuChevronDown style={{ marginLeft: "auto", fontSize: "12px", color: "#aaa" }} />}
      </button>
      {open && (
        <div style={{ position: "absolute", top: "calc(100% + 6px)", left: 0, background: "#fff", border: "1px solid #edf1ee", borderRadius: "12px", minWidth: "170px", zIndex: 1000, boxShadow: "0 8px 24px rgba(0,0,0,0.1)", padding: "6px" }}>
          {options.map((o) => (
            <div key={o.value} onClick={() => { onChange(o.value); setOpen(false); }}
              style={{ padding: "8px 14px", cursor: "pointer", borderRadius: "8px", fontSize: "13px", fontWeight: value === o.value ? 700 : 500, color: value === o.value ? accent : "#444", background: value === o.value ? `${accent}10` : "transparent" }}>
              {o.label}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ActionBtn({ onClick, title, bg, children }) {
  return (
    <div onClick={onClick} title={title}
      style={{ width: "32px", height: "32px", borderRadius: "8px", background: bg, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", transition: "transform 0.2s" }}
      onMouseEnter={(e) => (e.currentTarget.style.transform = "scale(1.1)")}
      onMouseLeave={(e) => (e.currentTarget.style.transform = "scale(1)")}>
      {children}
    </div>
  );
}

function LoadingState() {
  return (
    <div style={{ textAlign: "center", padding: "60px 20px" }}>
      <div className="spinner-border" style={{ color: "#1E8E3E", width: "2.5rem", height: "2.5rem" }} role="status" />
      <p style={{ marginTop: "16px", color: "#999", fontSize: "14px", fontWeight: 500 }}>Loading…</p>
    </div>
  );
}

function EmptyState({ search, statusFilter }) {
  return (
    <div style={{ textAlign: "center", padding: "60px 20px", borderRadius: "12px", border: "1px solid #edf1ee" }}>
      <div style={{ fontSize: "48px", marginBottom: "16px" }}>🏪</div>
      <h5 style={{ fontWeight: 700, color: "#333", marginBottom: "8px" }}>No Enquiries Found</h5>
      <p style={{ fontSize: "14px", color: "#999" }}>
        {search || statusFilter ? "Try adjusting your search or filter." : "Franchise enquiries will appear here when someone applies."}
      </p>
    </div>
  );
}

// ── Detail Modal ──────────────────────────────────────────────────────────────
function InfoRow({ label, value }) {
  return (
    <div style={{ background: "#f8f9fa", borderRadius: "10px", padding: "10px 14px" }}>
      <small style={{ color: "#aaa", fontSize: "11px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.5px", display: "block" }}>{label}</small>
      <p style={{ margin: "2px 0 0", fontWeight: 600, color: "#111827", fontSize: "13px" }}>
        {value ?? <span style={{ color: "#9ca3af" }}>—</span>}
      </p>
    </div>
  );
}

function DetailModal({ enquiry, onClose, onStatusUpdated }) {
  const [status, setStatus] = useState(enquiry.status);
  const [notes, setNotes]   = useState(enquiry.admin_notes || "");
  const [saving, setSaving] = useState(false);

  const inputStyle = { width: "100%", border: "1px solid #e5e7eb", borderRadius: "10px", padding: "10px 14px", fontSize: "13px", outline: "none", color: "#111827" };

  const handleSave = async () => {
    setSaving(true);
    try {
      await franchiseService.updateStatus(enquiry.id, { status, admin_notes: notes || null });
      toast.success("Status updated");
      onStatusUpdated({ ...enquiry, status, admin_notes: notes });
      onClose();
    } catch {
      toast.error("Failed to update status");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal show onHide={onClose} centered size="lg" scrollable>
      <Modal.Header closeButton style={{ background: "linear-gradient(135deg, #1E8E3E 0%, #0f5c26 100%)", color: "#fff", borderBottom: "none", padding: "1.2rem 1.8rem" }}>
        <Modal.Title style={{ fontWeight: 800, fontSize: "1rem", display: "flex", alignItems: "center", gap: "10px" }}>
          <div style={{ width: "34px", height: "34px", borderRadius: "9px", background: "rgba(255,255,255,0.18)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <LuStore size={18} color="#fff" />
          </div>
          {enquiry.full_name}
          <span style={{ background: "rgba(255,255,255,0.18)", fontSize: "11px", fontWeight: 700, padding: "3px 10px", borderRadius: "20px" }}>
            #{enquiry.id}
          </span>
        </Modal.Title>
      </Modal.Header>

      <Modal.Body style={{ background: "#f8fafc", padding: "24px" }}>
        {/* Info grid */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", marginBottom: "16px" }}>
          <InfoRow label="Full Name" value={enquiry.full_name} />
          <InfoRow label="Phone"
            value={<a href={`tel:${enquiry.phone}`} style={{ color: "#1E8E3E", fontWeight: 600, textDecoration: "none" }}>{enquiry.phone}</a>}
          />
          <InfoRow label="City / State" value={enquiry.city} />
          <InfoRow label="Space Available" value={enquiry.space || "—"} />
          <InfoRow label="Opening Timeline" value={enquiry.timeline || "—"} />
          <InfoRow label="Submitted On" value={fmtDateTime(enquiry.created_at)} />
        </div>

        {enquiry.questions && (
          <div style={{ background: "#fff", borderRadius: "14px", padding: "14px 16px", marginBottom: "16px", border: "1px solid #edf1ee" }}>
            <p style={{ fontSize: "11px", fontWeight: 700, color: "#9ca3af", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: "6px" }}>Questions / Notes</p>
            <p style={{ fontSize: "13.5px", color: "#374151", lineHeight: 1.7, margin: 0 }}>{enquiry.questions}</p>
          </div>
        )}

        {/* Status + Notes */}
        <div style={{ background: "#fff", borderRadius: "14px", padding: "16px", border: "1px solid #edf1ee" }}>
          <p style={{ margin: "0 0 10px", fontSize: "13px", fontWeight: 700, color: "#374151" }}>Update Status</p>
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "14px" }}>
            {STATUSES.map((s) => (
              <button key={s.value} onClick={() => setStatus(s.value)}
                style={{ padding: "6px 14px", borderRadius: "20px", cursor: "pointer", fontWeight: 700, fontSize: "12.5px", border: `1.5px solid ${status === s.value ? s.color : "#e5e7eb"}`, background: status === s.value ? s.bg : "#fff", color: status === s.value ? s.color : "#6b7280", transition: "all 0.15s" }}>
                {s.label}
              </button>
            ))}
          </div>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Admin notes (not visible to applicant)…"
            rows={3}
            style={{ ...inputStyle, resize: "vertical", marginBottom: "12px" }}
          />
          <Button onClick={handleSave} disabled={saving}
            style={{ background: "#1E8E3E", border: "none", borderRadius: "10px", fontWeight: 700, padding: "8px 22px" }}>
            {saving ? "Saving…" : "Update Status"}
          </Button>
        </div>
      </Modal.Body>
    </Modal>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────
const LIMIT = 20;

export default function FranchiseEnquiries() {
  const [enquiries, setEnquiries]     = useState([]);
  const [loading, setLoading]         = useState(false);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch]           = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage]               = useState(1);
  const [total, setTotal]             = useState(0);
  const [selected, setSelected]       = useState(null);
  const searchTimer                   = useRef(null);

  const totalPages = Math.ceil(total / LIMIT);

  const fetchData = (pg, srch, sf) => {
    setLoading(true);
    const params = new URLSearchParams({ page: pg, limit: LIMIT });
    if (srch) params.set("search", srch);
    if (sf)   params.set("status", sf);
    franchiseService.listEnquiries(params.toString())
      .then((res) => {
        const { enquiries: rows, pagination } = res.data.data;
        setEnquiries(rows);
        setTotal(pagination.total);
      })
      .catch(() => toast.error("Failed to load franchise enquiries"))
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchData(page, search, statusFilter); }, [page, search, statusFilter]);

  const handleSearch = (val) => {
    setSearchInput(val);
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => { setSearch(val); setPage(1); }, 500);
  };

  const handleStatusFilter = (val) => { setStatusFilter(val); setPage(1); };

  const handleStatusUpdated = (updated) => {
    setEnquiries((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
  };

  const hasFilters = searchInput || statusFilter;

  return (
    <div>
      {/* Page title */}
      <div style={{ marginBottom: "24px" }}>
        <h4 style={{ fontWeight: 800, color: "#111827", margin: 0 }}>Franchise Enquiries</h4>
        <p style={{ margin: "4px 0 0", color: "#9ca3af", fontSize: "13.5px" }}>
          Review and manage franchise interest from across India
        </p>
      </div>

      {/* White card */}
      <div style={{ background: "#fff", borderRadius: "16px", padding: "24px", boxShadow: "0 2px 12px rgba(0,0,0,0.06)" }}>

        {/* Filters */}
        <div style={{ display: "flex", gap: "10px", marginBottom: "20px", flexWrap: "wrap", alignItems: "center" }}>
          <SearchBar value={searchInput} onChange={handleSearch} />
          <FilterDropdown value={statusFilter} onChange={handleStatusFilter} options={STATUS_FILTER_OPTIONS} placeholder="All Statuses" />
          {hasFilters && (
            <button
              onClick={() => { setSearchInput(""); setSearch(""); setStatusFilter(""); setPage(1); }}
              style={{ height: "40px", border: "1px solid #fecaca", borderRadius: "10px", padding: "0 14px", background: "#fef2f2", cursor: "pointer", color: "#ef4444", fontWeight: 600, fontSize: "12.5px", display: "flex", alignItems: "center", gap: "6px" }}>
              <LuX size={13} /> Clear
            </button>
          )}
        </div>

        {/* Table */}
        {loading ? <LoadingState /> : enquiries.length === 0 ? (
          <EmptyState search={searchInput} statusFilter={statusFilter} />
        ) : (
          <>
            <div style={{ overflowX: "auto", borderRadius: "12px", border: "1px solid #edf1ee", boxShadow: "0 2px 8px rgba(0,0,0,0.04)" }}>
              <Table className="table mb-0" style={{ borderCollapse: "collapse", minWidth: "900px" }}>
                <thead>
                  <tr>
                    {["S.No", "Name", "Phone", "City / State", "Space", "Timeline", "Status", "Date", "Action"].map((c) => (
                      <TH key={c}>{c}</TH>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {enquiries.map((e, i) => (
                    <TR key={e.id} index={i}>
                      <TD style={{ fontWeight: 700, color: "#1E8E3E", fontSize: "13px" }}>
                        {(page - 1) * LIMIT + i + 1}
                      </TD>
                      <TD>
                        <p style={{ margin: 0, fontWeight: 700, fontSize: "13px", color: "#111827" }}>{e.full_name}</p>
                      </TD>
                      <TD>
                        <a href={`tel:${e.phone}`} style={{ color: "#1E8E3E", fontWeight: 500, textDecoration: "none" }}>
                          {e.phone}
                        </a>
                      </TD>
                      <TD style={{ color: "#374151", fontWeight: 500 }}>{e.city}</TD>
                      <TD style={{ color: "#6b7280" }}>{e.space || "—"}</TD>
                      <TD style={{ color: "#6b7280" }}>{e.timeline || "—"}</TD>
                      <TD><StatusBadge status={e.status} /></TD>
                      <TD style={{ color: "#9ca3af", whiteSpace: "nowrap", fontSize: "12px" }}>{fmtDate(e.created_at)}</TD>
                      <TD>
                        <ActionBtn onClick={() => setSelected(e)} title="View details" bg="#eff6ff">
                          <FaEye style={{ color: "#3b82f6", fontSize: "13px" }} />
                        </ActionBtn>
                      </TD>
                    </TR>
                  ))}
                </tbody>
              </Table>
            </div>

            {/* Count + page info */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 4px", fontSize: "13px", color: "#888", marginTop: "4px" }}>
              <span>Showing <strong style={{ color: "#111827" }}>{enquiries.length}</strong> of <strong style={{ color: "#111827" }}>{total}</strong></span>
              <span style={{ background: "#f0f9f3", padding: "4px 14px", borderRadius: "20px", fontWeight: 500, color: "#1E8E3E" }}>Page {page} of {totalPages || 1}</span>
            </div>

            {totalPages > 1 && (
              <GlobalPagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
            )}
          </>
        )}
      </div>

      {/* Detail modal */}
      {selected && (
        <DetailModal
          enquiry={selected}
          onClose={() => setSelected(null)}
          onStatusUpdated={(updated) => { handleStatusUpdated(updated); setSelected(null); }}
        />
      )}
    </div>
  );
}
