import { useState, useEffect, useRef } from "react";
import { Table, FormControl, Modal, Button } from "react-bootstrap";
import { FaSort, FaChevronDown, FaEye, FaFileExcel, FaCalendarAlt, FaFilter, FaCheckCircle, FaCoins } from "react-icons/fa";
import { MdBlock, MdCheckCircle, MdDelete, MdClose } from "react-icons/md";
import GlobalPagination from "../common/GlobalPagination";
import gymOwnerService from "../../services/gymOwnerService";
import toast from "react-hot-toast";

const formatDate = (iso) => {
  if (!iso) return "N/A";
  const d = new Date(iso);
  return `${String(d.getDate()).padStart(2, "0")}-${String(d.getMonth() + 1).padStart(2, "0")}-${d.getFullYear()}`;
};

const SORT_OPTIONS = [
  { key: "new", label: "Newest First", sortBy: "created_at", sortOrder: "DESC" },
  { key: "old", label: "Oldest First", sortBy: "created_at", sortOrder: "ASC"  },
  { key: "a-z", label: "Name A – Z",  sortBy: "full_name",  sortOrder: "ASC"  },
  { key: "z-a", label: "Name Z – A",  sortBy: "full_name",  sortOrder: "DESC" },
];
const SORT_LABEL = { new: "Newest", old: "Oldest", "a-z": "A – Z", "z-a": "Z – A" };

const SUB_STYLE = {
  active:  { bg: "#dcfce7", color: "#16a34a", dot: "#16a34a" },
  expired: { bg: "#fee2e2", color: "#ef4444", dot: "#ef4444" },
  unpaid:  { bg: "#fef3c7", color: "#d97706", dot: "#d97706" },
};

export default function GymOwnerTable() {
  const [gymOwners, setGymOwners]       = useState([]);
  const [pagination, setPagination]     = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [currentPage, setCurrentPage]   = useState(1);
  const [search, setSearch]             = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [loading, setLoading]           = useState(false);

  // Sort
  const [sortType, setSortType]                 = useState("");
  const [showSortDropdown, setShowSortDropdown] = useState(false);
  const sortRef   = useRef(null);

  // Status filter
  const [statusFilter, setStatusFilter]           = useState("");
  const [showStatusDropdown, setShowStatusDropdown] = useState(false);
  const statusRef = useRef(null);

  // Subscription filter
  const [subFilter, setSubFilter]           = useState("");
  const [showSubDropdown, setShowSubDropdown] = useState(false);
  const subRef    = useRef(null);

  // Date range
  const [startDate, setStartDate]       = useState("");
  const [endDate, setEndDate]           = useState("");
  const [showDatePicker, setShowDatePicker] = useState(false);
  const dateRef   = useRef(null);

  // Export
  const [isExporting, setIsExporting]   = useState(false);

  // Detail modal
  const [showDetail, setShowDetail]         = useState(false);
  const [selected, setSelected]             = useState(null);
  const [verifying, setVerifying]           = useState(false);

  // Block / Delete
  const [togglingId, setTogglingId]         = useState(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteTarget, setDeleteTarget]     = useState(null);
  const [isDeleting, setIsDeleting]         = useState(false);

  // Add Credits modal
  const [showCredits, setShowCredits]       = useState(false);
  const [creditsTarget, setCreditsTarget]   = useState(null);
  const [creditsAmount, setCreditsAmount]   = useState("");
  const [addingCredits, setAddingCredits]   = useState(false);

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => { setDebouncedSearch(search); setCurrentPage(1); }, 500);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => { fetchGymOwners(); }, [debouncedSearch, sortType, statusFilter, subFilter, currentPage, startDate, endDate]);

  // Close dropdowns on outside click
  useEffect(() => {
    const handler = (e) => {
      if (sortRef.current   && !sortRef.current.contains(e.target))   setShowSortDropdown(false);
      if (statusRef.current && !statusRef.current.contains(e.target)) setShowStatusDropdown(false);
      if (subRef.current    && !subRef.current.contains(e.target))    setShowSubDropdown(false);
      if (dateRef.current   && !dateRef.current.contains(e.target))   setShowDatePicker(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const buildParams = (overrides = {}) => {
    const params = new URLSearchParams();
    const s   = overrides.search    !== undefined ? overrides.search    : debouncedSearch;
    const st  = overrides.sortType  !== undefined ? overrides.sortType  : sortType;
    const sd  = overrides.startDate !== undefined ? overrides.startDate : startDate;
    const ed  = overrides.endDate   !== undefined ? overrides.endDate   : endDate;
    const pg  = overrides.page      !== undefined ? overrides.page      : currentPage;
    const lm  = overrides.limit     !== undefined ? overrides.limit     : pagination.limit;
    const sv  = overrides.status    !== undefined ? overrides.status    : statusFilter;
    const sub = overrides.sub       !== undefined ? overrides.sub       : subFilter;

    if (s) params.append("search", s);
    const option = SORT_OPTIONS.find((o) => o.key === st);
    if (option) { params.append("sortBy", option.sortBy); params.append("sortOrder", option.sortOrder); }
    if (sd) params.append("startDate", sd);
    if (ed) params.append("endDate", ed);
    if (sv) params.append("status", sv);
    if (sub) params.append("subscription_status", sub);
    params.append("page", pg);
    params.append("limit", lm);
    return params.toString();
  };

  const fetchGymOwners = () => {
    setLoading(true);
    gymOwnerService.list(buildParams())
      .then((res) => {
        const d = res?.data?.data || {};
        setGymOwners(d.gym_owners || []);
        const p = d.pagination || {};
        setPagination({ page: p.page || 1, limit: p.limit || 10, total: p.total || 0, totalPages: p.pages || 1 });
      })
      .catch(() => toast.error("Failed to fetch gym owners."))
      .finally(() => setLoading(false));
  };

  const handleExportExcel = () => {
    setIsExporting(true);
    gymOwnerService.list(buildParams({ page: 1, limit: 10000 }))
      .then(async (res) => {
        const data = res?.data?.data?.gym_owners || [];
        if (!data.length) { toast.error("No data to export."); return; }

        const { default: ExcelJS } = await import("exceljs");
        const rows = data.map((g, i) => ({
          "#":                    i + 1,
          "Full Name":            g.full_name || "N/A",
          "Email":                g.email || "—",
          "Phone":                g.phone_number ? `${g.phone_code || ""} ${g.phone_number}`.trim() : "—",
          "Gym Name":             g.gym_name || "—",
          "City":                 g.city || "—",
          "State":                g.state || "—",
          "Address":              g.address || "—",
          "Pincode":              g.pincode || "—",
          "Subscription Status":  g.subscription_status || "—",
          "Subscription Starts":  g.subscription_starts_at ? formatDate(g.subscription_starts_at) : "—",
          "Subscription Ends":    g.subscription_ends_at   ? formatDate(g.subscription_ends_at)   : "—",
          "Plan Credits":         g.plan_credits ?? 0,
          "Verified":             g.is_verified ? "Yes" : "No",
          "Active":               g.is_active ? "Active" : "Blocked",
          "Joined":               formatDate(g.created_at),
        }));

        const wb = new ExcelJS.Workbook();
        const ws = wb.addWorksheet("GymOwners");
        ws.columns = [
          { width: 5 }, { width: 22 }, { width: 28 }, { width: 16 },
          { width: 22 }, { width: 14 }, { width: 14 }, { width: 30 },
          { width: 10 }, { width: 16 }, { width: 16 }, { width: 16 },
          { width: 12 }, { width: 10 }, { width: 10 }, { width: 14 },
        ];
        ws.addRow(Object.keys(rows[0]));
        rows.forEach(row => ws.addRow(Object.values(row)));
        const dateStr = new Date().toISOString().slice(0, 10);
        const buffer = await wb.xlsx.writeBuffer();
        const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url; a.download = `gym_owners_export_${dateStr}.xlsx`;
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        toast.success(`Exported ${rows.length} gym owners to Excel.`);
      })
      .catch(() => toast.error("Export failed."))
      .finally(() => setIsExporting(false));
  };

  const handleVerify = () => {
    if (!selected) return;
    setVerifying(true);
    gymOwnerService.verify(selected.id)
      .then((res) => {
        toast.success(res?.data?.message || "Gym owner verified.");
        setShowDetail(false);
        fetchGymOwners();
      })
      .catch((err) => toast.error(err?.response?.data?.message || "Verification failed."))
      .finally(() => setVerifying(false));
  };

  const handleToggleStatus = (g) => {
    setTogglingId(g.id);
    gymOwnerService.toggleActive(g.id)
      .then(() => {
        toast.success(g.is_active ? "Gym owner blocked." : "Gym owner unblocked.");
        fetchGymOwners();
      })
      .catch((err) => toast.error(err?.response?.data?.message || "Failed to update status."))
      .finally(() => setTogglingId(null));
  };

  const handleDelete = () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    gymOwnerService.delete(deleteTarget.id)
      .then(() => {
        toast.success("Gym owner deleted.");
        setShowDeleteModal(false);
        setDeleteTarget(null);
        fetchGymOwners();
      })
      .catch((err) => toast.error(err?.response?.data?.message || "Failed to delete."))
      .finally(() => setIsDeleting(false));
  };

  const handleAddCredits = () => {
    const amount = Number(creditsAmount);
    if (!amount || amount <= 0) { toast.error("Enter a valid amount."); return; }
    setAddingCredits(true);
    gymOwnerService.recharge(creditsTarget.id, amount)
      .then((res) => {
        toast.success(res?.data?.message || `₹${amount} credits added.`);
        setShowCredits(false);
        setCreditsAmount("");
        setCreditsTarget(null);
        fetchGymOwners();
      })
      .catch((err) => toast.error(err?.response?.data?.message || "Failed to add credits."))
      .finally(() => setAddingCredits(false));
  };

  const clearDateRange = () => { setStartDate(""); setEndDate(""); setCurrentPage(1); };
  const hasDateFilter  = startDate || endDate;

  const columns = ["#", "Gym Owner", "Contact", "Gym Details", "Subscription", "Credits", "Active", "Actions"];

  return (
    <div style={{ background: "#fff", borderRadius: "16px", padding: "24px", boxShadow: "0 2px 12px rgba(0,0,0,0.06)" }}>

      {/* ── Toolbar ── */}
      <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "16px", flexWrap: "wrap" }}>

        {/* Search */}
        <div style={{ position: "relative", flex: 1, minWidth: "200px" }}>
          <svg style={{ position: "absolute", left: "13px", top: "50%", transform: "translateY(-50%)", color: "#aaa" }} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <FormControl
            type="text"
            placeholder="Search by name, email, phone, gym name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ height: "42px", borderRadius: "10px", border: "1px solid #e5e5e5", paddingLeft: "40px", fontSize: "13px", boxShadow: "none" }}
          />
        </div>

        {/* Status Filter */}
        <div style={{ position: "relative" }} ref={statusRef}>
          <button onClick={() => setShowStatusDropdown(!showStatusDropdown)}
            style={{ height: "42px", border: `1px solid ${statusFilter ? "#f59e0b" : "#e5e5e5"}`, borderRadius: "10px", padding: "0 14px", background: statusFilter ? "#fffbeb" : "#fff", cursor: "pointer", display: "flex", alignItems: "center", gap: "7px", minWidth: "130px", fontWeight: 600, fontSize: "13px", color: statusFilter ? "#d97706" : "#555" }}
          >
            <FaFilter style={{ fontSize: "12px", color: statusFilter ? "#d97706" : "#aaa" }} />
            {statusFilter === "active" ? "Active" : statusFilter === "blocked" ? "Blocked" : "All Status"}
            {statusFilter
              ? <MdClose style={{ marginLeft: "auto", fontSize: "14px", color: "#d97706" }} onClick={(e) => { e.stopPropagation(); setStatusFilter(""); setCurrentPage(1); }} />
              : <FaChevronDown style={{ marginLeft: "auto", fontSize: "11px", color: "#aaa" }} />
            }
          </button>
          {showStatusDropdown && (
            <div style={{ position: "absolute", top: "calc(100% + 6px)", left: 0, background: "#fff", border: "1px solid #edf1ee", borderRadius: "12px", minWidth: "145px", zIndex: 1000, boxShadow: "0 8px 24px rgba(0,0,0,0.1)", padding: "6px" }}>
              {[{ key: "", label: "All Status", dot: "#6b7280" }, { key: "active", label: "Active", dot: "#16a34a" }, { key: "blocked", label: "Blocked", dot: "#ef4444" }].map(({ key, label, dot }) => (
                <div key={key} onClick={() => { setStatusFilter(key); setShowStatusDropdown(false); setCurrentPage(1); }}
                  style={{ padding: "9px 14px", cursor: "pointer", borderRadius: "8px", fontSize: "13px", fontWeight: statusFilter === key ? 700 : 500, color: statusFilter === key ? "#d97706" : "#444", background: statusFilter === key ? "#fffbeb" : "transparent", display: "flex", alignItems: "center", gap: "8px" }}>
                  <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: dot, flexShrink: 0 }} />
                  {label}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Subscription Filter */}
        <div style={{ position: "relative" }} ref={subRef}>
          <button onClick={() => setShowSubDropdown(!showSubDropdown)}
            style={{ height: "42px", border: `1px solid ${subFilter ? "#0d9488" : "#e5e5e5"}`, borderRadius: "10px", padding: "0 14px", background: subFilter ? "#f0fdfa" : "#fff", cursor: "pointer", display: "flex", alignItems: "center", gap: "7px", minWidth: "150px", fontWeight: 600, fontSize: "13px", color: subFilter ? "#0d9488" : "#555" }}
          >
            <FaFilter style={{ fontSize: "12px", color: subFilter ? "#0d9488" : "#aaa" }} />
            {subFilter ? subFilter.charAt(0).toUpperCase() + subFilter.slice(1) : "Subscription"}
            {subFilter
              ? <MdClose style={{ marginLeft: "auto", fontSize: "14px", color: "#0d9488" }} onClick={(e) => { e.stopPropagation(); setSubFilter(""); setCurrentPage(1); }} />
              : <FaChevronDown style={{ marginLeft: "auto", fontSize: "11px", color: "#aaa" }} />
            }
          </button>
          {showSubDropdown && (
            <div style={{ position: "absolute", top: "calc(100% + 6px)", left: 0, background: "#fff", border: "1px solid #edf1ee", borderRadius: "12px", minWidth: "160px", zIndex: 1000, boxShadow: "0 8px 24px rgba(0,0,0,0.1)", padding: "6px" }}>
              {[{ key: "", label: "All", dot: "#6b7280" }, { key: "active", label: "Active", dot: "#16a34a" }, { key: "expired", label: "Expired", dot: "#ef4444" }, { key: "unpaid", label: "Unpaid", dot: "#d97706" }].map(({ key, label, dot }) => (
                <div key={key} onClick={() => { setSubFilter(key); setShowSubDropdown(false); setCurrentPage(1); }}
                  style={{ padding: "9px 14px", cursor: "pointer", borderRadius: "8px", fontSize: "13px", fontWeight: subFilter === key ? 700 : 500, color: subFilter === key ? "#0d9488" : "#444", background: subFilter === key ? "#f0fdfa" : "transparent", display: "flex", alignItems: "center", gap: "8px" }}>
                  <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: dot, flexShrink: 0 }} />
                  {label}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Date Range */}
        <div style={{ position: "relative" }} ref={dateRef}>
          <button onClick={() => setShowDatePicker(!showDatePicker)}
            style={{ height: "42px", border: `1px solid ${hasDateFilter ? "#6366f1" : "#e5e5e5"}`, borderRadius: "10px", padding: "0 14px", background: hasDateFilter ? "#f5f3ff" : "#fff", cursor: "pointer", display: "flex", alignItems: "center", gap: "7px", fontWeight: 600, fontSize: "13px", color: hasDateFilter ? "#6366f1" : "#555" }}
          >
            <FaCalendarAlt style={{ color: hasDateFilter ? "#6366f1" : "#aaa", fontSize: "13px" }} />
            {hasDateFilter ? `${startDate || "—"} → ${endDate || "—"}` : "Date Range"}
            {hasDateFilter
              ? <MdClose style={{ marginLeft: "4px", color: "#6366f1", fontSize: "14px" }} onClick={(e) => { e.stopPropagation(); clearDateRange(); }} />
              : <FaChevronDown style={{ marginLeft: "4px", fontSize: "11px", color: "#aaa" }} />
            }
          </button>
          {showDatePicker && (
            <div style={{ position: "absolute", top: "calc(100% + 6px)", left: 0, background: "#fff", border: "1px solid #edf1ee", borderRadius: "12px", zIndex: 1000, boxShadow: "0 8px 24px rgba(0,0,0,0.1)", padding: "16px", minWidth: "280px" }}>
              <p style={{ margin: "0 0 10px", fontWeight: 700, fontSize: "13px", color: "#111827" }}>Filter by Registration Date</p>
              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                {[{ label: "From", val: startDate, set: (v) => { setStartDate(v); setCurrentPage(1); }, max: endDate }, { label: "To", val: endDate, set: (v) => { setEndDate(v); setCurrentPage(1); }, min: startDate }].map((f) => (
                  <div key={f.label}>
                    <label style={{ fontSize: "11px", color: "#6b7280", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.5px", display: "block", marginBottom: "4px" }}>{f.label}</label>
                    <input type="date" value={f.val} max={f.max || undefined} min={f.min || undefined} onChange={(e) => f.set(e.target.value)}
                      style={{ width: "100%", padding: "8px 10px", border: "1px solid #e5e5e5", borderRadius: "8px", fontSize: "13px", color: "#111827" }} />
                  </div>
                ))}
                <div style={{ display: "flex", gap: "8px" }}>
                  <button onClick={clearDateRange} style={{ flex: 1, padding: "8px", border: "1px solid #e5e5e5", borderRadius: "8px", background: "#fff", fontSize: "13px", cursor: "pointer", color: "#6b7280", fontWeight: 600 }}>Clear</button>
                  <button onClick={() => setShowDatePicker(false)} style={{ flex: 1, padding: "8px", border: "none", borderRadius: "8px", background: "#6366f1", fontSize: "13px", cursor: "pointer", color: "#fff", fontWeight: 600 }}>Apply</button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Sort */}
        <div style={{ position: "relative" }} ref={sortRef}>
          <button onClick={() => setShowSortDropdown(!showSortDropdown)}
            style={{ height: "42px", border: `1px solid ${sortType ? "#0d9488" : "#e5e5e5"}`, borderRadius: "10px", padding: "0 14px", background: sortType ? "#f0fdfa" : "#fff", cursor: "pointer", display: "flex", alignItems: "center", gap: "7px", minWidth: "130px", fontWeight: 600, fontSize: "13px", color: sortType ? "#0d9488" : "#555" }}
          >
            <FaSort style={{ color: sortType ? "#0d9488" : "#aaa", fontSize: "13px" }} />
            {sortType ? `Sort: ${SORT_LABEL[sortType]}` : "Sort By"}
            <FaChevronDown style={{ marginLeft: "auto", fontSize: "11px", color: "#aaa" }} />
          </button>
          {showSortDropdown && (
            <div style={{ position: "absolute", top: "calc(100% + 6px)", right: 0, background: "#fff", border: "1px solid #edf1ee", borderRadius: "12px", minWidth: "160px", zIndex: 1000, boxShadow: "0 8px 24px rgba(0,0,0,0.1)", padding: "6px" }}>
              {SORT_OPTIONS.map(({ key, label }) => (
                <div key={key} onClick={() => { setSortType(key); setShowSortDropdown(false); setCurrentPage(1); }}
                  style={{ padding: "9px 14px", cursor: "pointer", borderRadius: "8px", fontSize: "13px", fontWeight: sortType === key ? 700 : 500, color: sortType === key ? "#0d9488" : "#444", background: sortType === key ? "#f0fdfa" : "transparent" }}>
                  {label}
                </div>
              ))}
              {sortType && (
                <div onClick={() => { setSortType(""); setShowSortDropdown(false); }}
                  style={{ padding: "9px 14px", cursor: "pointer", borderRadius: "8px", fontSize: "13px", color: "#ef4444", fontWeight: 600 }}>Clear Sort</div>
              )}
            </div>
          )}
        </div>

        {/* Export */}
        <button onClick={handleExportExcel} disabled={isExporting}
          style={{ height: "42px", border: "1px solid #16a34a", borderRadius: "10px", padding: "0 16px", background: isExporting ? "#f0f9f3" : "#16a34a", cursor: isExporting ? "wait" : "pointer", display: "flex", alignItems: "center", gap: "8px", fontWeight: 600, fontSize: "13px", color: isExporting ? "#16a34a" : "#fff", whiteSpace: "nowrap" }}>
          <FaFileExcel style={{ fontSize: "15px" }} />
          {isExporting ? "Exporting…" : "Export Excel"}
        </button>
      </div>

      {/* Active filters strip */}
      {(hasDateFilter || sortType || statusFilter || subFilter) && (
        <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "12px", flexWrap: "wrap" }}>
          <span style={{ fontSize: "12px", color: "#6b7280", fontWeight: 600 }}>Active filters:</span>
          {statusFilter && (
            <span style={{ background: "#fffbeb", color: "#d97706", borderRadius: "20px", padding: "3px 10px", fontSize: "12px", fontWeight: 600, display: "flex", alignItems: "center", gap: "5px" }}>
              <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: statusFilter === "active" ? "#16a34a" : "#ef4444" }} />
              {statusFilter === "active" ? "Active" : "Blocked"}
              <MdClose style={{ cursor: "pointer", fontSize: "13px" }} onClick={() => { setStatusFilter(""); setCurrentPage(1); }} />
            </span>
          )}
          {subFilter && (
            <span style={{ background: "#f0fdfa", color: "#0d9488", borderRadius: "20px", padding: "3px 10px", fontSize: "12px", fontWeight: 600, display: "flex", alignItems: "center", gap: "5px" }}>
              {subFilter.charAt(0).toUpperCase() + subFilter.slice(1)}
              <MdClose style={{ cursor: "pointer", fontSize: "13px" }} onClick={() => { setSubFilter(""); setCurrentPage(1); }} />
            </span>
          )}
          {hasDateFilter && (
            <span style={{ background: "#f5f3ff", color: "#6366f1", borderRadius: "20px", padding: "3px 10px", fontSize: "12px", fontWeight: 600, display: "flex", alignItems: "center", gap: "5px" }}>
              {startDate || "—"} → {endDate || "—"}
              <MdClose style={{ cursor: "pointer", fontSize: "13px" }} onClick={clearDateRange} />
            </span>
          )}
          {sortType && (
            <span style={{ background: "#f0fdfa", color: "#0d9488", borderRadius: "20px", padding: "3px 10px", fontSize: "12px", fontWeight: 600, display: "flex", alignItems: "center", gap: "5px" }}>
              {SORT_LABEL[sortType]}
              <MdClose style={{ cursor: "pointer", fontSize: "13px" }} onClick={() => setSortType("")} />
            </span>
          )}
        </div>
      )}

      {/* ── Table ── */}
      {loading ? (
        <div style={{ textAlign: "center", padding: "60px 20px" }}>
          <div className="spinner-border" style={{ color: "#0d9488", width: "2.5rem", height: "2.5rem" }} role="status" />
          <p style={{ marginTop: "16px", color: "#999", fontSize: "14px", fontWeight: 500 }}>Loading…</p>
        </div>
      ) : gymOwners.length > 0 ? (
        <>
          <div style={{ borderRadius: "12px", border: "1px solid #edf1ee", boxShadow: "0 2px 8px rgba(0,0,0,0.04)", overflow: "hidden" }}>
            <div style={{ overflowX: "auto" }}>
              <Table className="table mb-0" style={{ borderCollapse: "collapse", tableLayout: "fixed", minWidth: "900px", width: "100%" }}>
                <thead>
                  <tr>
                    {columns.map((col) => {
                      const w = { "#": "48px", "Gym Owner": "175px", "Contact": "200px", "Gym Details": "170px", "Subscription": "130px", "Credits": "90px", "Active": "90px", "Actions": "160px" };
                      return (
                        <th key={col} style={{ background: "#0d9488", color: "#fff", fontWeight: 600, fontSize: "12px", padding: "12px 14px", whiteSpace: "nowrap", borderBottom: "2px solid #0a7c72", letterSpacing: "0.3px", width: w[col] || "auto" }}>{col}</th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {gymOwners.map((g, i) => {
                    const ss = SUB_STYLE[g.subscription_status] || SUB_STYLE.unpaid;
                    return (
                      <tr key={g.id}
                        style={{ borderBottom: "1px solid #edf1ee", background: i % 2 === 0 ? "#fff" : "#fafcfa", transition: "background 0.2s" }}
                        onMouseEnter={(e) => (e.currentTarget.style.background = "#f0fdfa")}
                        onMouseLeave={(e) => (e.currentTarget.style.background = i % 2 === 0 ? "#fff" : "#fafcfa")}
                      >
                        {/* # */}
                        <td style={{ padding: "10px 14px", fontSize: "13px", fontWeight: 700, color: "#0d9488", verticalAlign: "middle" }}>
                          {(pagination.page - 1) * pagination.limit + i + 1}
                        </td>

                        {/* Gym Owner */}
                        <td style={{ padding: "10px 14px", verticalAlign: "middle" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                            {g.avatar_url ? (
                              <img src={g.avatar_url} alt={g.full_name} referrerPolicy="no-referrer" style={{ width: "36px", height: "36px", borderRadius: "50%", objectFit: "cover", border: "2px solid #edf1ee", flexShrink: 0 }} />
                            ) : (
                              <div style={{ width: "36px", height: "36px", borderRadius: "50%", background: "linear-gradient(135deg, #0d9488, #2dd4bf)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: "14px", flexShrink: 0 }}>
                                {(g.full_name || "G").charAt(0).toUpperCase()}
                              </div>
                            )}
                            <div>
                              <p style={{ margin: 0, fontWeight: 700, fontSize: "13px", color: "#111827", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: "120px" }}>{g.full_name || "N/A"}</p>
                              <p style={{ margin: 0, fontSize: "11px", color: "#aaa" }}>{formatDate(g.created_at)}</p>
                            </div>
                          </div>
                        </td>

                        {/* Contact */}
                        <td style={{ padding: "10px 14px", verticalAlign: "middle" }}>
                          <div style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
                            <span style={{ fontSize: "12px", color: "#3b82f6", fontWeight: 500, wordBreak: "break-all" }}>{g.email || "—"}</span>
                            <span style={{ fontSize: "12px", color: "#555", whiteSpace: "nowrap" }}>{g.phone_number ? `${g.phone_code || ""} ${g.phone_number}`.trim() : "—"}</span>
                          </div>
                        </td>

                        {/* Gym Details */}
                        <td style={{ padding: "10px 14px", verticalAlign: "middle" }}>
                          <p style={{ margin: 0, fontSize: "12px", fontWeight: 700, color: "#111", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={g.gym_name}>{g.gym_name || "—"}</p>
                          <p style={{ margin: 0, fontSize: "11px", color: "#888", whiteSpace: "nowrap" }}>{[g.city, g.state].filter(Boolean).join(", ") || "—"}</p>
                          {!g.is_verified && (
                            <span style={{ fontSize: "10px", fontWeight: 700, color: "#d97706", background: "#fef3c7", borderRadius: "10px", padding: "1px 7px", marginTop: "3px", display: "inline-block" }}>Unverified</span>
                          )}
                        </td>

                        {/* Subscription */}
                        <td style={{ padding: "10px 14px", verticalAlign: "middle" }}>
                          <span style={{ background: ss.bg, color: ss.color, borderRadius: "20px", padding: "3px 10px", fontSize: "11px", fontWeight: 700, display: "inline-flex", alignItems: "center", gap: "4px", whiteSpace: "nowrap" }}>
                            <span style={{ width: "5px", height: "5px", borderRadius: "50%", background: ss.dot }} />
                            {(g.subscription_status || "unpaid").charAt(0).toUpperCase() + (g.subscription_status || "unpaid").slice(1)}
                          </span>
                          {g.subscription_ends_at && (
                            <p style={{ margin: "3px 0 0", fontSize: "10px", color: "#aaa" }}>Until {formatDate(g.subscription_ends_at)}</p>
                          )}
                        </td>

                        {/* Credits */}
                        <td style={{ padding: "10px 14px", verticalAlign: "middle" }}>
                          <span style={{ fontSize: "14px", fontWeight: 800, color: "#0d9488" }}>{g.plan_credits ?? 0}</span>
                        </td>

                        {/* Active */}
                        <td style={{ padding: "10px 14px", verticalAlign: "middle" }}>
                          <span style={{ background: g.is_active ? "#dcfce7" : "#fee2e2", color: g.is_active ? "#16a34a" : "#ef4444", borderRadius: "20px", padding: "3px 10px", fontSize: "11px", fontWeight: 700, display: "inline-flex", alignItems: "center", gap: "4px" }}>
                            <span style={{ width: "5px", height: "5px", borderRadius: "50%", background: g.is_active ? "#16a34a" : "#ef4444" }} />
                            {g.is_active ? "Active" : "Blocked"}
                          </span>
                        </td>

                        {/* Actions */}
                        <td style={{ padding: "10px 14px", verticalAlign: "middle" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                            {/* View */}
                            <div onClick={() => { setSelected(g); setShowDetail(true); }} title="View Details"
                              style={{ width: "32px", height: "32px", borderRadius: "8px", background: "#eff6ff", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}
                              onMouseEnter={(e) => (e.currentTarget.style.transform = "scale(1.1)")}
                              onMouseLeave={(e) => (e.currentTarget.style.transform = "scale(1)")}>
                              <FaEye style={{ color: "#3b82f6", fontSize: "14px" }} />
                            </div>

                            {/* Add Credits */}
                            <div onClick={() => { setCreditsTarget(g); setCreditsAmount(""); setShowCredits(true); }} title="Add Credits"
                              style={{ width: "32px", height: "32px", borderRadius: "8px", background: "#f0fdfa", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}
                              onMouseEnter={(e) => (e.currentTarget.style.transform = "scale(1.1)")}
                              onMouseLeave={(e) => (e.currentTarget.style.transform = "scale(1)")}>
                              <FaCoins style={{ color: "#0d9488", fontSize: "13px" }} />
                            </div>

                            {/* Block / Unblock */}
                            <div onClick={() => { if (togglingId !== g.id) handleToggleStatus(g); }} title={g.is_active ? "Block" : "Unblock"}
                              style={{ width: "32px", height: "32px", borderRadius: "8px", background: g.is_active ? "#fef2f2" : "#dcfce7", display: "flex", alignItems: "center", justifyContent: "center", cursor: togglingId === g.id ? "wait" : "pointer" }}
                              onMouseEnter={(e) => (e.currentTarget.style.transform = "scale(1.1)")}
                              onMouseLeave={(e) => (e.currentTarget.style.transform = "scale(1)")}>
                              {g.is_active ? <MdBlock style={{ color: "#ef4444", fontSize: "16px" }} /> : <MdCheckCircle style={{ color: "#16a34a", fontSize: "16px" }} />}
                            </div>

                            {/* Delete */}
                            <div onClick={() => { setDeleteTarget(g); setShowDeleteModal(true); }} title="Delete"
                              style={{ width: "32px", height: "32px", borderRadius: "8px", background: "#fef2f2", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}
                              onMouseEnter={(e) => (e.currentTarget.style.transform = "scale(1.1)")}
                              onMouseLeave={(e) => (e.currentTarget.style.transform = "scale(1)")}>
                              <MdDelete style={{ color: "#ef4444", fontSize: "16px" }} />
                            </div>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </Table>
            </div>
          </div>

          {/* Footer */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 4px", fontSize: "13px", color: "#888", marginTop: "4px" }}>
            <span>Showing <strong style={{ color: "#111827" }}>{gymOwners.length}</strong> of <strong style={{ color: "#111827" }}>{pagination.total}</strong> gym owners</span>
            <span style={{ background: "#f0fdfa", padding: "4px 14px", borderRadius: "20px", fontWeight: 500, color: "#0d9488" }}>Page {pagination.page} of {pagination.totalPages}</span>
          </div>

          {pagination.totalPages > 1 && (
            <GlobalPagination currentPage={pagination.page} totalPages={pagination.totalPages} onPageChange={setCurrentPage} />
          )}
        </>
      ) : (
        <div style={{ textAlign: "center", padding: "60px 20px", borderRadius: "12px", border: "1px solid #edf1ee" }}>
          <div style={{ fontSize: "48px", marginBottom: "16px" }}>🏋️</div>
          <h5 style={{ fontWeight: 700, color: "#333", marginBottom: "8px" }}>No Gym Owners Found</h5>
          <p style={{ fontSize: "14px", color: "#999" }}>
            {debouncedSearch ? `No results for "${debouncedSearch}"` : "No gym owners match your current filters."}
          </p>
        </div>
      )}

      {/* ── Detail Modal ── */}
      <Modal show={showDetail} onHide={() => setShowDetail(false)} size="lg" centered scrollable>
        <Modal.Header closeButton style={{ background: "linear-gradient(135deg, #0d9488, #0a7c72)", color: "#fff", borderBottom: "none", padding: "1.25rem 1.75rem" }}>
          <Modal.Title style={{ fontWeight: 700, fontSize: "1.1rem" }}>Gym Owner Details</Modal.Title>
        </Modal.Header>
        <Modal.Body style={{ background: "#f8f9fa", padding: "1.5rem 1.75rem" }}>
          {selected && (() => {
            const ss = SUB_STYLE[selected.subscription_status] || SUB_STYLE.unpaid;
            const Section = ({ title, children }) => (
              <div style={{ background: "#fff", borderRadius: "12px", padding: "18px", marginBottom: "14px", boxShadow: "0 1px 4px rgba(0,0,0,0.05)" }}>
                <h6 style={{ fontWeight: 700, color: "#0d9488", marginBottom: "14px", paddingBottom: "8px", borderBottom: "1px solid #edf1ee", fontSize: "13px", textTransform: "uppercase", letterSpacing: "0.5px" }}>{title}</h6>
                {children}
              </div>
            );
            const Row = ({ label, value }) => (
              <div style={{ display: "flex", justifyContent: "space-between", padding: "6px 0", borderBottom: "1px solid #f8f9fa", fontSize: "13px" }}>
                <span style={{ color: "#6b7280", fontWeight: 500 }}>{label}</span>
                <span style={{ color: "#111827", fontWeight: 600, textAlign: "right", maxWidth: "60%" }}>{value || "—"}</span>
              </div>
            );
            return (
              <>
                {/* Profile header */}
                <div style={{ display: "flex", alignItems: "center", gap: "16px", background: "#fff", borderRadius: "12px", padding: "18px", marginBottom: "14px", boxShadow: "0 1px 4px rgba(0,0,0,0.05)" }}>
                  {selected.avatar_url ? (
                    <img src={selected.avatar_url} alt={selected.full_name} style={{ width: "64px", height: "64px", borderRadius: "50%", objectFit: "cover", border: "3px solid #ccfbf1" }} />
                  ) : (
                    <div style={{ width: "64px", height: "64px", borderRadius: "50%", background: "linear-gradient(135deg, #0d9488, #2dd4bf)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, fontSize: "24px", color: "#fff", flexShrink: 0 }}>
                      {(selected.full_name || "G").charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div style={{ flex: 1 }}>
                    <h5 style={{ margin: 0, fontWeight: 800, color: "#111827" }}>{selected.full_name || "N/A"}</h5>
                    <p style={{ margin: "2px 0 0", color: "#6b7280", fontSize: "13px" }}>{selected.email}</p>
                    <div style={{ display: "flex", gap: "8px", marginTop: "8px", flexWrap: "wrap" }}>
                      <span style={{ background: selected.is_active ? "#dcfce7" : "#fee2e2", color: selected.is_active ? "#16a34a" : "#ef4444", borderRadius: "20px", padding: "2px 10px", fontSize: "11px", fontWeight: 700 }}>
                        {selected.is_active ? "Active" : "Blocked"}
                      </span>
                      <span style={{ background: selected.is_verified ? "#dcfce7" : "#fef3c7", color: selected.is_verified ? "#16a34a" : "#d97706", borderRadius: "20px", padding: "2px 10px", fontSize: "11px", fontWeight: 700 }}>
                        {selected.is_verified ? "Verified" : "Unverified"}
                      </span>
                      <span style={{ background: ss.bg, color: ss.color, borderRadius: "20px", padding: "2px 10px", fontSize: "11px", fontWeight: 700 }}>
                        {(selected.subscription_status || "unpaid").charAt(0).toUpperCase() + (selected.subscription_status || "unpaid").slice(1)}
                      </span>
                    </div>
                  </div>
                  <div style={{ textAlign: "center", background: "#f0fdfa", border: "2px solid #ccfbf1", borderRadius: "12px", padding: "12px 20px" }}>
                    <p style={{ margin: 0, fontSize: "24px", fontWeight: 900, color: "#0d9488" }}>{selected.plan_credits ?? 0}</p>
                    <p style={{ margin: 0, fontSize: "11px", color: "#6b7280", fontWeight: 600 }}>Plan Credits</p>
                  </div>
                </div>

                <Section title="Gym Information">
                  <Row label="Gym Name"   value={selected.gym_name} />
                  <Row label="City"       value={selected.city} />
                  <Row label="State"      value={selected.state} />
                  <Row label="Address"    value={selected.address} />
                  <Row label="Pincode"    value={selected.pincode} />
                </Section>

                <Section title="Contact">
                  <Row label="Phone" value={selected.phone_number ? `${selected.phone_code || ""} ${selected.phone_number}`.trim() : null} />
                  <Row label="Email" value={selected.email} />
                </Section>

                <Section title="Subscription">
                  <Row label="Status"         value={selected.subscription_status} />
                  <Row label="Starts"         value={selected.subscription_starts_at ? formatDate(selected.subscription_starts_at) : null} />
                  <Row label="Expires"        value={selected.subscription_ends_at   ? formatDate(selected.subscription_ends_at)   : null} />
                  <Row label="Registered On"  value={formatDate(selected.created_at)} />
                </Section>
              </>
            );
          })()}
        </Modal.Body>
        <Modal.Footer style={{ borderTop: "1px solid #edf1ee", padding: "12px 20px", background: "#fff", display: "flex", gap: "10px", justifyContent: "flex-end" }}>
          {selected && !selected.is_verified && (
            <button onClick={handleVerify} disabled={verifying}
              style={{ padding: "8px 20px", borderRadius: "10px", border: "none", background: "#1E8E3E", color: "#fff", fontWeight: 700, fontSize: "13px", cursor: verifying ? "wait" : "pointer", display: "flex", alignItems: "center", gap: "7px" }}>
              <FaCheckCircle size={13} />
              {verifying ? "Verifying…" : "Verify Gym Owner"}
            </button>
          )}
          <button onClick={() => { setCreditsTarget(selected); setCreditsAmount(""); setShowDetail(false); setShowCredits(true); }}
            style={{ padding: "8px 20px", borderRadius: "10px", border: "none", background: "#0d9488", color: "#fff", fontWeight: 700, fontSize: "13px", cursor: "pointer", display: "flex", alignItems: "center", gap: "7px" }}>
            <FaCoins size={13} />
            Add Credits
          </button>
          <Button variant="secondary" onClick={() => setShowDetail(false)} style={{ borderRadius: "10px", fontWeight: 600, fontSize: "13px" }}>Close</Button>
        </Modal.Footer>
      </Modal>

      {/* ── Add Credits Modal ── */}
      <Modal show={showCredits} onHide={() => { if (!addingCredits) { setShowCredits(false); setCreditsAmount(""); } }} centered>
        <Modal.Header closeButton style={{ background: "linear-gradient(135deg, #0d9488, #0a7c72)", color: "#fff", borderBottom: "none" }}>
          <Modal.Title style={{ fontWeight: 700, fontSize: "1rem" }}>Add Plan Credits</Modal.Title>
        </Modal.Header>
        <Modal.Body style={{ padding: "1.5rem" }}>
          {creditsTarget && (
            <div style={{ background: "#f0fdfa", border: "1px solid #ccfbf1", borderRadius: "10px", padding: "12px 16px", marginBottom: "16px" }}>
              <p style={{ margin: 0, fontWeight: 600, color: "#111" }}>{creditsTarget.full_name}</p>
              <p style={{ margin: "2px 0 0", fontSize: "13px", color: "#6b7280" }}>{creditsTarget.gym_name || creditsTarget.email}</p>
              <p style={{ margin: "6px 0 0", fontSize: "13px" }}>Current balance: <strong style={{ color: "#0d9488" }}>{creditsTarget.plan_credits ?? 0}</strong></p>
            </div>
          )}
          <label style={{ fontSize: "12px", fontWeight: 700, color: "#374151", textTransform: "uppercase", letterSpacing: "0.5px", display: "block", marginBottom: "6px" }}>Amount (₹) to Credit</label>
          <input
            type="number" min="1"
            value={creditsAmount}
            onChange={(e) => setCreditsAmount(e.target.value)}
            placeholder="e.g. 500"
            style={{ width: "100%", padding: "10px 14px", border: "1px solid #e5e5e5", borderRadius: "10px", fontSize: "14px", outline: "none", color: "#111" }}
          />
          <p style={{ margin: "8px 0 0", fontSize: "11px", color: "#9ca3af" }}>Credits will be added instantly to the gym owner's wallet.</p>
        </Modal.Body>
        <Modal.Footer style={{ borderTop: "1px solid #edf1ee", padding: "12px 20px", background: "#fff" }}>
          <Button variant="secondary" onClick={() => { setShowCredits(false); setCreditsAmount(""); }} disabled={addingCredits} style={{ borderRadius: "10px", fontWeight: 600, fontSize: "13px" }}>Cancel</Button>
          <button onClick={handleAddCredits} disabled={addingCredits || !creditsAmount}
            style={{ padding: "8px 24px", borderRadius: "10px", border: "none", background: addingCredits || !creditsAmount ? "#a1a1aa" : "#0d9488", color: "#fff", fontWeight: 700, fontSize: "13px", cursor: addingCredits || !creditsAmount ? "not-allowed" : "pointer", display: "flex", alignItems: "center", gap: "7px" }}>
            <FaCoins size={12} />
            {addingCredits ? "Adding…" : "Add Credits"}
          </button>
        </Modal.Footer>
      </Modal>

      {/* ── Delete Confirm Modal ── */}
      <Modal show={showDeleteModal} onHide={() => { if (!isDeleting) { setShowDeleteModal(false); setDeleteTarget(null); } }} centered>
        <Modal.Header closeButton style={{ borderBottom: "none", paddingBottom: 0 }}>
          <Modal.Title style={{ fontWeight: 700, color: "#ef4444", fontSize: "1.1rem" }}>Delete Gym Owner</Modal.Title>
        </Modal.Header>
        <Modal.Body style={{ padding: "1rem 1.5rem 1.5rem" }}>
          <div style={{ textAlign: "center", padding: "10px 0" }}>
            <div style={{ width: "56px", height: "56px", borderRadius: "50%", background: "#fef2f2", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 14px" }}>
              <MdDelete style={{ fontSize: "26px", color: "#ef4444" }} />
            </div>
            <p style={{ margin: 0, fontSize: "15px", color: "#374151" }}>
              Are you sure you want to delete <strong>{deleteTarget?.full_name || deleteTarget?.gym_name}</strong>?
            </p>
            <p style={{ margin: "8px 0 0", fontSize: "12px", color: "#9ca3af" }}>This action cannot be undone. The gym owner's account will be permanently deactivated.</p>
          </div>
        </Modal.Body>
        <Modal.Footer style={{ borderTop: "none", justifyContent: "center", gap: "12px" }}>
          <Button variant="secondary" onClick={() => { setShowDeleteModal(false); setDeleteTarget(null); }} disabled={isDeleting} style={{ borderRadius: "10px", fontWeight: 600, minWidth: "90px" }}>Cancel</Button>
          <button onClick={handleDelete} disabled={isDeleting}
            style={{ padding: "8px 24px", borderRadius: "10px", border: "none", background: "#ef4444", color: "#fff", fontWeight: 700, fontSize: "14px", cursor: isDeleting ? "wait" : "pointer", minWidth: "90px" }}>
            {isDeleting ? "Deleting…" : "Delete"}
          </button>
        </Modal.Footer>
      </Modal>
    </div>
  );
}
