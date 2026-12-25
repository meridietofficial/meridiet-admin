import { useState, useEffect, useRef } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Button } from "react-bootstrap";
import { FaArrowLeft, FaEdit, FaTrash, FaPlus, FaToggleOn, FaToggleOff, FaUpload, FaTimes, FaChevronDown, FaChevronRight } from "react-icons/fa";
import { LuBookOpen, LuFileText, LuLayers } from "react-icons/lu";
import courseService from "../../services/courseService";
import toast from "react-hot-toast";

// ── Shared style helpers ───────────────────────────────────────────────────────
function CFInput({ label, required, span2, children }) {
  return (
    <div style={{ marginBottom: "16px", gridColumn: span2 ? "1 / -1" : undefined }}>
      <label style={{ display: "block", fontSize: "12.5px", fontWeight: 700, color: "#374151", marginBottom: "6px" }}>
        {label}{required && <span style={{ color: "#ef4444" }}> *</span>}
      </label>
      {children}
    </div>
  );
}
const cfInputStyle = {
  width: "100%", border: "1px solid #e5e7eb", borderRadius: "10px",
  padding: "10px 14px", fontSize: "13px", outline: "none", color: "#111827", background: "#fff",
};

function SectionHeader({ icon: Icon, title, subtitle }) {
  return (
    <div style={{ background: "linear-gradient(135deg, #1E8E3E 0%, #0f5c26 100%)", borderRadius: "12px 12px 0 0", padding: "18px 24px", display: "flex", alignItems: "center", gap: "12px" }}>
      <div style={{ width: "36px", height: "36px", borderRadius: "9px", background: "rgba(255,255,255,0.18)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
        <Icon size={18} color="#fff" />
      </div>
      <div>
        <p style={{ margin: 0, fontWeight: 800, fontSize: "15px", color: "#fff" }}>{title}</p>
        {subtitle && <p style={{ margin: 0, fontSize: "12px", color: "rgba(255,255,255,0.65)" }}>{subtitle}</p>}
      </div>
    </div>
  );
}

function ActionBtn({ onClick, title, bg, children, disabled }) {
  return (
    <div onClick={disabled ? undefined : onClick} title={title}
      style={{ width: "30px", height: "30px", borderRadius: "7px", background: disabled ? "#f3f4f6" : bg, display: "flex", alignItems: "center", justifyContent: "center", cursor: disabled ? "not-allowed" : "pointer", opacity: disabled ? 0.5 : 1, transition: "transform 0.15s", flexShrink: 0 }}
      onMouseEnter={(e) => !disabled && (e.currentTarget.style.transform = "scale(1.1)")}
      onMouseLeave={(e) => (e.currentTarget.style.transform = "scale(1)")}>
      {children}
    </div>
  );
}

// ── Blank defaults ─────────────────────────────────────────────────────────────
const BLANK_COURSE = {
  title: "", description: "", syllabus: "", type: "long",
  duration: "", language: "", eligibility: "",
  fee: "", original_fee: "", emi_enabled: false,
  intro_video_id: "", is_active: true, sort_order: "",
};
const BLANK_SECTION = { title: "", sort_order: "", is_active: true };
const BLANK_LECTURE = {
  title: "", video_id: "", ppt_url: "", short_description: "",
  duration_minutes: "", sort_order: "", is_active: true,
};

// ═════════════════════════════════════════════════════════════════════════════
//  MAIN COMPONENT
// ═════════════════════════════════════════════════════════════════════════════
export default function CourseForm() {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEdit = Boolean(id);

  // ── Course form ────────────────────────────────────────────────────────────
  const [courseForm, setCourseForm] = useState(BLANK_COURSE);
  const [courseLoading, setCourseLoading] = useState(isEdit);
  const [courseSaving, setCourseSaving] = useState(false);

  // ── Edit mode: sections with embedded lectures ─────────────────────────────
  const [sections, setSections] = useState([]);
  const [unsectioned, setUnsectioned] = useState([]);
  const [contentLoading, setContentLoading] = useState(false);

  // ── Create mode: pending sections ─────────────────────────────────────────
  // Each: { _tid, form: {title,sort_order,is_active}, lectures: [{_tid,form,file}] }
  const [pendingSections, setPendingSections] = useState([]);

  // ── Section form state ─────────────────────────────────────────────────────
  const [showSectionForm, setShowSectionForm] = useState(false);
  // editingSection: null=new, { id }=edit existing, { _tid }=edit pending
  const [editingSection, setEditingSection] = useState(null);
  const [sectionForm, setSectionForm] = useState(BLANK_SECTION);
  const [sectionSaving, setSectionSaving] = useState(false);
  const [deletingSecId, setDeletingSecId] = useState(null);
  const [togglingSecId, setTogglingSecId] = useState(null);

  // ── Lecture form state ─────────────────────────────────────────────────────
  const [showLectureForm, setShowLectureForm] = useState(false);
  // which section owns this lecture form: DB id (edit mode) or _tid (create mode)
  const [lectureTargetSection, setLectureTargetSection] = useState(null);
  // editingLecture: null=new, { id }=edit existing, { _tid }=edit pending
  const [editingLecture, setEditingLecture] = useState(null);
  const [lectureForm, setLectureForm] = useState(BLANK_LECTURE);
  const [pptFile, setPptFile] = useState(null);
  const [lectureSaving, setLectureSaving] = useState(false);
  const [deletingLecId, setDeletingLecId] = useState(null);
  const [togglingLecId, setTogglingLecId] = useState(null);
  const pptFileRef = useRef(null);

  // ── Collapsed sections ─────────────────────────────────────────────────────
  const [collapsedSections, setCollapsedSections] = useState(new Set());

  // ── Load course (edit mode) ────────────────────────────────────────────────
  useEffect(() => {
    if (!isEdit) return;
    setCourseLoading(true);
    courseService.getCourse(id)
      .then((res) => {
        const c = res?.data?.data;
        if (!c) { toast.error("Course not found."); navigate("/dashboard/course-management?tab=courses"); return; }
        setCourseForm({
          title:          c.title || "",
          description:    c.description || "",
          syllabus:       c.syllabus || "",
          type:           c.type || "long",
          duration:       c.duration || "",
          language:       c.language || "",
          eligibility:    c.eligibility || "",
          fee:            c.fee != null ? String(c.fee) : "",
          original_fee:   c.original_fee != null ? String(c.original_fee) : "",
          emi_enabled:    !!c.emi_enabled,
          intro_video_id: c.intro_video_id || "",
          is_active:      !!c.is_active,
          sort_order:     c.sort_order != null ? String(c.sort_order) : "0",
        });
      })
      .catch(() => toast.error("Failed to load course."))
      .finally(() => setCourseLoading(false));
  }, [id, isEdit]);

  // ── Load content (sections + lectures) in edit mode ────────────────────────
  useEffect(() => {
    if (!isEdit) return;
    fetchContent();
  }, [id, isEdit]);

  const fetchContent = () => {
    setContentLoading(true);
    courseService.getCourseContent(id)
      .then((res) => {
        const data = res?.data?.data;
        setSections(data?.sections || []);
        setUnsectioned(data?.unsectioned || []);
      })
      .catch(() => toast.error("Failed to load sections."))
      .finally(() => setContentLoading(false));
  };

  // ── Course save ────────────────────────────────────────────────────────────
  const handleCFChange = (field, value) => setCourseForm((p) => ({ ...p, [field]: value }));

  const buildLectureFd = (form, file) => {
    const fd = new FormData();
    fd.append("title",             form.title.trim());
    fd.append("video_id",          form.video_id.trim());
    fd.append("short_description", form.short_description.trim());
    fd.append("duration_minutes",  form.duration_minutes || "");
    fd.append("sort_order",        form.sort_order !== "" ? String(form.sort_order) : "0");
    fd.append("is_active",         form.is_active ? "1" : "0");
    if (file) fd.append("ppt_file", file);
    else       fd.append("ppt_url",  form.ppt_url.trim());
    return fd;
  };

  const saveCourse = async () => {
    if (!courseForm.title.trim()) { toast.error("Title is required."); return; }
    if (!courseForm.fee || isNaN(Number(courseForm.fee))) { toast.error("Fee is required."); return; }
    setCourseSaving(true);
    const payload = {
      title:          courseForm.title.trim(),
      description:    courseForm.description.trim() || null,
      syllabus:       courseForm.syllabus.trim() || null,
      type:           courseForm.type,
      duration:       courseForm.duration.trim() || null,
      language:       courseForm.language.trim() || null,
      eligibility:    courseForm.eligibility.trim() || null,
      fee:            Number(courseForm.fee),
      original_fee:   courseForm.original_fee ? Number(courseForm.original_fee) : null,
      emi_enabled:    courseForm.emi_enabled ? 1 : 0,
      intro_video_id: courseForm.intro_video_id.trim() || null,
      is_active:      courseForm.is_active ? 1 : 0,
      sort_order:     courseForm.sort_order !== "" ? Number(courseForm.sort_order) : 0,
    };
    try {
      if (isEdit) {
        await courseService.updateCourse(id, payload);
        toast.success("Course updated.");
      } else {
        const res = await courseService.createCourse(payload);
        const newId = res?.data?.data?.id;
        // Save pending sections and their lectures sequentially
        for (const ps of pendingSections) {
          try {
            const secRes = await courseService.createSection(newId, {
              title:      ps.form.title.trim(),
              sort_order: ps.form.sort_order !== "" ? Number(ps.form.sort_order) : 0,
              is_active:  ps.form.is_active ? 1 : 0,
            });
            const sectionId = secRes?.data?.data?.id;
            for (const pl of ps.lectures) {
              try {
                await courseService.createLectureInSection(newId, sectionId, buildLectureFd(pl.form, pl.file));
              } catch {
                toast.error(`Failed to save lecture "${pl.form.title}".`);
              }
            }
          } catch {
            toast.error(`Failed to save section "${ps.form.title}".`);
          }
        }
        const sCount = pendingSections.length;
        const lCount = pendingSections.reduce((acc, s) => acc + s.lectures.length, 0);
        toast.success(`Course created${sCount ? ` with ${sCount} section${sCount > 1 ? "s" : ""}` : ""}${lCount ? `, ${lCount} lecture${lCount > 1 ? "s" : ""}` : ""}.`);
        navigate(`/dashboard/course-management/${newId}/edit`);
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to save course.");
    } finally {
      setCourseSaving(false);
    }
  };

  // ── Section form helpers ───────────────────────────────────────────────────
  const handleSFChange = (field, value) => setSectionForm((p) => ({ ...p, [field]: value }));

  const openAddSection = () => {
    setEditingSection(null);
    setSectionForm(BLANK_SECTION);
    setShowSectionForm(true);
    setTimeout(() => document.getElementById("sf-title")?.focus(), 50);
  };

  const openEditSection = (sec) => {
    setEditingSection(sec.id ? { id: sec.id } : { _tid: sec._tid });
    setSectionForm({ title: sec.title || "", sort_order: sec.sort_order != null ? String(sec.sort_order) : "", is_active: !!sec.is_active });
    setShowSectionForm(true);
    setTimeout(() => document.getElementById("sf-title")?.focus(), 50);
  };

  const cancelSectionForm = () => { setShowSectionForm(false); setEditingSection(null); };

  const saveSection = async () => {
    if (!sectionForm.title.trim()) { toast.error("Section title is required."); return; }

    if (!isEdit) {
      // Create mode — queue locally
      if (editingSection?._tid) {
        setPendingSections((p) => p.map((ps) =>
          ps._tid === editingSection._tid ? { ...ps, form: { ...sectionForm } } : ps
        ));
      } else {
        setPendingSections((p) => [...p, { _tid: Date.now().toString(), form: { ...sectionForm }, lectures: [] }]);
      }
      toast.success(editingSection ? "Section updated." : "Section added.");
      cancelSectionForm();
      return;
    }

    // Edit mode — save to API
    setSectionSaving(true);
    try {
      if (editingSection?.id) {
        await courseService.updateSection(id, editingSection.id, {
          title:      sectionForm.title.trim(),
          sort_order: sectionForm.sort_order !== "" ? Number(sectionForm.sort_order) : 0,
          is_active:  sectionForm.is_active ? 1 : 0,
        });
        toast.success("Section updated.");
      } else {
        await courseService.createSection(id, {
          title:      sectionForm.title.trim(),
          sort_order: sectionForm.sort_order !== "" ? Number(sectionForm.sort_order) : 0,
          is_active:  sectionForm.is_active ? 1 : 0,
        });
        toast.success("Section added.");
      }
      cancelSectionForm();
      fetchContent();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to save section.");
    } finally {
      setSectionSaving(false);
    }
  };

  const handleDeleteSection = (sec) => {
    const lCount = sec.lectures?.length || 0;
    const msg = lCount
      ? `Delete "${sec.title}"? This will also delete all ${lCount} lecture${lCount > 1 ? "s" : ""} in it.`
      : `Delete section "${sec.title}"? This cannot be undone.`;
    if (!window.confirm(msg)) return;

    if (!isEdit) {
      setPendingSections((p) => p.filter((ps) => ps._tid !== sec._tid));
      toast.success("Section removed.");
      return;
    }

    setDeletingSecId(sec.id);
    courseService.deleteSection(id, sec.id)
      .then(() => { toast.success("Section deleted."); fetchContent(); })
      .catch(() => toast.error("Failed to delete section."))
      .finally(() => setDeletingSecId(null));
  };

  const handleToggleSection = (sec) => {
    if (!isEdit) {
      setPendingSections((p) => p.map((ps) =>
        ps._tid === sec._tid ? { ...ps, form: { ...ps.form, is_active: !ps.form.is_active } } : ps
      ));
      return;
    }
    setTogglingSecId(sec.id);
    courseService.toggleSection(id, sec.id)
      .then(() => { toast.success("Section status updated."); fetchContent(); })
      .catch(() => toast.error("Failed to toggle section."))
      .finally(() => setTogglingSecId(null));
  };

  const toggleCollapse = (secKey) => {
    setCollapsedSections((prev) => {
      const next = new Set(prev);
      next.has(secKey) ? next.delete(secKey) : next.add(secKey);
      return next;
    });
  };

  // ── Lecture form helpers ───────────────────────────────────────────────────
  const handleLFChange = (field, value) => setLectureForm((p) => ({ ...p, [field]: value }));

  const openAddLecture = (sectionKey) => {
    setLectureTargetSection(sectionKey);
    setEditingLecture(null);
    setLectureForm(BLANK_LECTURE);
    setPptFile(null);
    if (pptFileRef.current) pptFileRef.current.value = "";
    setShowLectureForm(true);
    // Ensure section is expanded
    setCollapsedSections((prev) => { const next = new Set(prev); next.delete(sectionKey); return next; });
    setTimeout(() => document.getElementById("lf-title")?.focus(), 50);
  };

  const openEditLecture = (sectionKey, lec) => {
    setLectureTargetSection(sectionKey);
    setEditingLecture(lec.id ? { id: lec.id } : { _tid: lec._tid });
    setLectureForm({
      title:             lec.title || "",
      video_id:          lec.video_id || "",
      ppt_url:           lec.ppt_url || "",
      short_description: lec.short_description || "",
      duration_minutes:  lec.duration_minutes != null ? String(lec.duration_minutes) : "",
      sort_order:        lec.sort_order != null ? String(lec.sort_order) : "",
      is_active:         !!lec.is_active,
    });
    setPptFile(null);
    if (pptFileRef.current) pptFileRef.current.value = "";
    setShowLectureForm(true);
    setCollapsedSections((prev) => { const next = new Set(prev); next.delete(sectionKey); return next; });
    setTimeout(() => document.getElementById("lf-title")?.focus(), 50);
  };

  const cancelLectureForm = () => {
    setShowLectureForm(false);
    setEditingLecture(null);
    setLectureTargetSection(null);
    setPptFile(null);
    if (pptFileRef.current) pptFileRef.current.value = "";
  };

  const handlePptFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const allowed = ["application/pdf", "application/vnd.ms-powerpoint", "application/vnd.openxmlformats-officedocument.presentationml.presentation"];
    if (!allowed.includes(file.type)) { toast.error("Only PDF, PPT or PPTX files are allowed."); e.target.value = ""; return; }
    if (file.size > 20 * 1024 * 1024) { toast.error("File must be under 20 MB."); e.target.value = ""; return; }
    setPptFile(file);
    handleLFChange("ppt_url", "");
  };

  const saveLecture = async () => {
    if (!lectureForm.title.trim())    { toast.error("Lecture title is required."); return; }
    if (!lectureForm.video_id.trim()) { toast.error("Video ID is required."); return; }

    if (!isEdit) {
      // Create mode — queue within the pending section
      setPendingSections((prev) => prev.map((ps) => {
        if (ps._tid !== lectureTargetSection) return ps;
        const newLec = { _tid: Date.now().toString(), form: { ...lectureForm }, file: pptFile };
        if (editingLecture?._tid) {
          return { ...ps, lectures: ps.lectures.map((pl) => pl._tid === editingLecture._tid ? { ...pl, form: { ...lectureForm }, file: pptFile ?? pl.file } : pl) };
        }
        return { ...ps, lectures: [...ps.lectures, newLec] };
      }));
      toast.success(editingLecture ? "Lecture updated." : "Lecture added.");
      cancelLectureForm();
      return;
    }

    // Edit mode — save to API
    setLectureSaving(true);
    try {
      const fd = buildLectureFd(lectureForm, pptFile);
      if (editingLecture?.id) {
        await courseService.updateLectureInSection(id, lectureTargetSection, editingLecture.id, fd);
        toast.success("Lecture updated.");
      } else {
        await courseService.createLectureInSection(id, lectureTargetSection, fd);
        toast.success("Lecture added.");
      }
      cancelLectureForm();
      fetchContent();
    } catch (err) {
      if (!err?.response) {
        // No response — likely blocked by a server proxy (Nginx) due to file size.
        // The server must have: client_max_body_size 25m;  in nginx.conf
        toast.error(
          pptFile
            ? `Upload failed — the file (${(pptFile.size / 1024 / 1024).toFixed(1)} MB) may exceed the server's upload limit. Ask your server admin to set client_max_body_size 25m in Nginx.`
            : "Failed to save lecture. Check your connection and try again."
        );
      } else {
        toast.error(err.response.data?.message || "Failed to save lecture.");
      }
    } finally {
      setLectureSaving(false);
    }
  };

  const handleDeleteLecture = (sectionKey, lec) => {
    if (!window.confirm(`Delete lecture "${lec.title}"? This cannot be undone.`)) return;

    if (!isEdit) {
      setPendingSections((prev) => prev.map((ps) =>
        ps._tid === sectionKey ? { ...ps, lectures: ps.lectures.filter((pl) => pl._tid !== lec._tid) } : ps
      ));
      return;
    }

    setDeletingLecId(lec.id);
    courseService.deleteLectureInSection(id, sectionKey, lec.id)
      .then(() => { toast.success("Lecture deleted."); fetchContent(); })
      .catch(() => toast.error("Failed to delete lecture."))
      .finally(() => setDeletingLecId(null));
  };

  const handleToggleLecture = (sectionKey, lec) => {
    setTogglingLecId(lec.id);
    courseService.toggleLectureInSection(id, sectionKey, lec.id)
      .then(() => { toast.success("Lecture status updated."); fetchContent(); })
      .catch(() => toast.error("Failed to toggle lecture."))
      .finally(() => setTogglingLecId(null));
  };

  // ── Render helpers ─────────────────────────────────────────────────────────
  const totalPendingLectures = pendingSections.reduce((acc, s) => acc + s.lectures.length, 0);

  if (courseLoading) {
    return (
      <div style={{ textAlign: "center", padding: "80px 0" }}>
        <div className="spinner-border" style={{ color: "#1E8E3E", width: "2.5rem", height: "2.5rem" }} role="status" />
        <p style={{ marginTop: "16px", color: "#999", fontSize: "14px" }}>Loading course...</p>
      </div>
    );
  }

  // shared lecture form panel
  const renderLectureForm = () => (
    <div style={{ background: "#f8fafc", borderRadius: "10px", border: "1.5px solid #bbf7d0", padding: "18px", margin: "12px 0" }}>
      <p style={{ margin: "0 0 14px", fontWeight: 700, fontSize: "13px", color: "#1E8E3E" }}>
        {editingLecture ? "Edit Lecture" : "New Lecture"}
      </p>
      <input ref={pptFileRef} type="file" accept=".pdf,.ppt,.pptx" style={{ display: "none" }} onChange={handlePptFileSelect} />
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0 14px" }}>

        <CFInput label="Title" required span2>
          <input id="lf-title" value={lectureForm.title} onChange={(e) => handleLFChange("title", e.target.value)}
            placeholder="e.g. Introduction to Nutrition" style={cfInputStyle} />
        </CFInput>

        <CFInput label="Video ID (YouTube)" required>
          <input value={lectureForm.video_id} onChange={(e) => handleLFChange("video_id", e.target.value)}
            placeholder="e.g. xbnmuBPHofU" style={cfInputStyle} />
        </CFInput>
        <CFInput label="Duration (minutes)">
          <input type="number" value={lectureForm.duration_minutes} onChange={(e) => handleLFChange("duration_minutes", e.target.value)}
            placeholder="e.g. 45" style={cfInputStyle} />
        </CFInput>

        <CFInput label="PPT / Slides (PDF, PPT, PPTX — optional)" span2>
          <div style={{ ...cfInputStyle, padding: 0, display: "flex", alignItems: "center", overflow: "hidden", cursor: "pointer" }}
            onClick={() => !pptFile && !lectureForm.ppt_url && pptFileRef.current?.click()}>
            <div style={{ width: "40px", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, borderRight: "1px solid #e5e7eb", alignSelf: "stretch" }}>
              <LuFileText size={14} color={pptFile ? "#2563eb" : lectureForm.ppt_url ? "#16a34a" : "#9ca3af"} />
            </div>
            <span style={{ flex: 1, padding: "10px 12px", fontSize: "13px", color: pptFile ? "#1d4ed8" : lectureForm.ppt_url ? "#16a34a" : "#9ca3af", fontWeight: pptFile || lectureForm.ppt_url ? 600 : 400, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              {pptFile ? `${pptFile.name}  (${(pptFile.size / 1024 / 1024).toFixed(1)} MB)` : lectureForm.ppt_url ? lectureForm.ppt_url : "No file chosen"}
            </span>
            {(pptFile || lectureForm.ppt_url) ? (
              <div style={{ display: "flex", alignItems: "center", gap: "1px", paddingRight: "6px" }}>
                <button type="button" onClick={(e) => { e.stopPropagation(); pptFileRef.current?.click(); }}
                  style={{ height: "28px", padding: "0 10px", border: "1px solid #e5e7eb", borderRadius: "6px", background: "#fff", fontSize: "11px", fontWeight: 700, color: "#374151", cursor: "pointer" }}>Replace</button>
                <button type="button" onClick={(e) => { e.stopPropagation(); setPptFile(null); handleLFChange("ppt_url", ""); if (pptFileRef.current) pptFileRef.current.value = ""; }}
                  style={{ width: "28px", height: "28px", border: "1px solid #fecaca", borderRadius: "6px", background: "#fef2f2", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", marginLeft: "4px" }}>
                  <FaTimes size={9} color="#ef4444" />
                </button>
              </div>
            ) : (
              <button type="button" onClick={(e) => { e.stopPropagation(); pptFileRef.current?.click(); }}
                style={{ height: "28px", padding: "0 12px", marginRight: "6px", border: "1px solid #e5e7eb", borderRadius: "6px", background: "#fff", fontSize: "11px", fontWeight: 700, color: "#374151", cursor: "pointer", display: "flex", alignItems: "center", gap: "4px" }}>
                <FaUpload size={9} /> Browse
              </button>
            )}
          </div>
        </CFInput>

        <CFInput label="Sort Order">
          <input type="number" value={lectureForm.sort_order} onChange={(e) => handleLFChange("sort_order", e.target.value)} placeholder="0" style={cfInputStyle} />
        </CFInput>
        <CFInput label="Visibility">
          <div style={{ ...cfInputStyle, display: "flex", alignItems: "center" }}>
            <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer", margin: 0, width: "100%" }}>
              <input type="checkbox" checked={lectureForm.is_active} onChange={(e) => handleLFChange("is_active", e.target.checked)}
                style={{ width: "15px", height: "15px", accentColor: "#1E8E3E", cursor: "pointer" }} />
              <span style={{ fontSize: "13px", fontWeight: 600, color: "#374151" }}>Visible to students</span>
            </label>
          </div>
        </CFInput>

        <CFInput label="Short Description" span2>
          <textarea value={lectureForm.short_description} onChange={(e) => handleLFChange("short_description", e.target.value)}
            placeholder="What students will learn..." rows={2} style={{ ...cfInputStyle, resize: "vertical" }} />
        </CFInput>
      </div>

      <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end", marginTop: "8px", paddingTop: "14px", borderTop: "1px solid #e5e7eb" }}>
        <Button variant="light" onClick={cancelLectureForm} disabled={lectureSaving}
          style={{ fontWeight: 600, borderRadius: "9px", border: "1px solid #e5e7eb", fontSize: "13px" }}>Cancel</Button>
        <Button onClick={saveLecture} disabled={lectureSaving}
          style={{ background: "#1E8E3E", border: "none", borderRadius: "9px", fontWeight: 700, padding: "8px 22px", fontSize: "13px", minWidth: "120px" }}>
          {lectureSaving ? (pptFile ? "Uploading…" : "Saving…") : editingLecture ? "Update Lecture" : "Add Lecture"}
        </Button>
      </div>
    </div>
  );

  // renders a single section (edit mode uses sec.id; create mode uses sec._tid as key)
  const renderSection = (sec, secKey, isPending = false) => {
    const isCollapsed = collapsedSections.has(secKey);
    const lectures = isPending ? sec.lectures : (sec.lectures || []);
    const isLectureFormHere = showLectureForm && lectureTargetSection === secKey;

    return (
      <div key={secKey} style={{ border: `1.5px solid ${isPending ? "#fde68a" : "#e5e7eb"}`, borderRadius: "12px", overflow: "hidden", marginBottom: "12px" }}>
        {/* Section header */}
        <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 16px", background: isPending ? "#fffbeb" : "#f8fafc", borderBottom: isCollapsed ? "none" : "1px solid #e5e7eb" }}>
          <div onClick={() => toggleCollapse(secKey)} style={{ cursor: "pointer", display: "flex", alignItems: "center", color: "#9ca3af" }}>
            {isCollapsed ? <FaChevronRight size={11} /> : <FaChevronDown size={11} />}
          </div>

          <div style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: "10px", cursor: "pointer" }} onClick={() => toggleCollapse(secKey)}>
            <span style={{ fontWeight: 700, fontSize: "13.5px", color: "#111827", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{sec.title || sec.form?.title}</span>
            <span style={{ fontSize: "11px", color: "#9ca3af", flexShrink: 0 }}>
              {lectures.length} lecture{lectures.length !== 1 ? "s" : ""}
            </span>
            {(sec.sort_order != null || sec.form?.sort_order != null) && (
              <span style={{ fontSize: "11px", color: "#9ca3af", flexShrink: 0 }}>· Sort {isPending ? sec.form.sort_order || 0 : sec.sort_order}</span>
            )}
          </div>

          {/* Active badge */}
          <span style={{ fontSize: "11px", fontWeight: 700, padding: "2px 9px", borderRadius: "20px", flexShrink: 0,
            background: (isPending ? sec.form.is_active : sec.is_active) ? "#f0fdf4" : "#fef2f2",
            color:      (isPending ? sec.form.is_active : sec.is_active) ? "#16a34a" : "#ef4444",
            border: `1px solid ${(isPending ? sec.form.is_active : sec.is_active) ? "#bbf7d0" : "#fecaca"}` }}>
            {(isPending ? sec.form.is_active : sec.is_active) ? "Active" : "Hidden"}
          </span>
          {isPending && (
            <span style={{ fontSize: "11px", fontWeight: 700, padding: "2px 9px", borderRadius: "20px", background: "#fffbeb", color: "#d97706", border: "1px solid #fde68a", flexShrink: 0 }}>Queued</span>
          )}

          {/* Action buttons */}
          <div style={{ display: "flex", gap: "5px", flexShrink: 0 }}>
            <ActionBtn onClick={() => openEditSection(isPending ? { _tid: sec._tid, ...sec.form } : sec)} title="Edit section" bg="#f0fdf4">
              <FaEdit style={{ color: "#16a34a", fontSize: "11px" }} />
            </ActionBtn>
            {!isPending && isEdit && (
              <ActionBtn onClick={() => handleToggleSection(sec)} title={sec.is_active ? "Hide section" : "Show section"} bg="#f0f4ff" disabled={togglingSecId === sec.id}>
                {togglingSecId === sec.id
                  ? <span className="spinner-border spinner-border-sm" style={{ color: "#4f46e5", width: "11px", height: "11px" }} />
                  : sec.is_active ? <FaToggleOn style={{ color: "#4f46e5", fontSize: "12px" }} /> : <FaToggleOff style={{ color: "#9ca3af", fontSize: "12px" }} />}
              </ActionBtn>
            )}
            <ActionBtn onClick={() => handleDeleteSection(isPending ? { _tid: sec._tid, title: sec.form.title, lectures } : sec)} title="Delete section" bg="#fef2f2" disabled={deletingSecId === sec.id}>
              {deletingSecId === sec.id
                ? <span className="spinner-border spinner-border-sm" style={{ color: "#ef4444", width: "11px", height: "11px" }} />
                : <FaTrash style={{ color: "#ef4444", fontSize: "10px" }} />}
            </ActionBtn>
          </div>
        </div>

        {/* Section body */}
        {!isCollapsed && (
          <div style={{ padding: "14px 16px" }}>
            {/* Lecture list */}
            {lectures.length > 0 && (
              <div style={{ display: "flex", flexDirection: "column", gap: "7px", marginBottom: "12px" }}>
                {lectures.map((lec, idx) => (
                  isPending
                    ? <PendingLectureRow key={lec._tid} lec={lec} index={idx}
                        onEdit={() => openEditLecture(secKey, { ...lec.form, _tid: lec._tid })}
                        onRemove={() => handleDeleteLecture(secKey, lec)} />
                    : <LectureRow key={lec.id} lec={lec} index={idx}
                        onEdit={() => openEditLecture(secKey, lec)}
                        onToggle={() => handleToggleLecture(secKey, lec)}
                        onDelete={() => handleDeleteLecture(secKey, lec)}
                        toggling={togglingLecId === lec.id}
                        deleting={deletingLecId === lec.id} />
                ))}
              </div>
            )}

            {/* Inline lecture form for this section */}
            {isLectureFormHere && renderLectureForm()}

            {/* Add Lecture button */}
            {!isLectureFormHere && (
              <button onClick={() => openAddLecture(secKey)}
                style={{ height: "34px", border: "1px dashed #bbf7d0", borderRadius: "8px", padding: "0 14px", background: "#f0fdf4", color: "#1E8E3E", fontWeight: 700, fontSize: "12.5px", cursor: "pointer", display: "flex", alignItems: "center", gap: "6px" }}>
                <FaPlus size={10} /> Add Lecture
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div style={{ padding: "0 0 60px" }}>
      {/* ── Page header ── */}
      <div style={{ display: "flex", alignItems: "center", gap: "14px", marginBottom: "24px" }}>
        <button onClick={() => navigate("/dashboard/course-management?tab=courses")}
          style={{ width: "38px", height: "38px", borderRadius: "10px", border: "1px solid #e5e7eb", background: "#fff", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, boxShadow: "0 1px 4px rgba(0,0,0,0.06)" }}>
          <FaArrowLeft size={14} color="#6b7280" />
        </button>
        <div>
          <h4 style={{ margin: 0, fontWeight: 800, fontSize: "18px", color: "#111827" }}>
            {isEdit ? "Edit Course" : "Add New Course"}
          </h4>
          <p style={{ margin: 0, fontSize: "12.5px", color: "#9ca3af" }}>
            {isEdit ? "Update course details and manage sections & lectures" : "Fill in details, then add sections and lectures"}
          </p>
        </div>
      </div>

      {/* ── Course Details Card ── */}
      <div style={{ background: "#fff", borderRadius: "14px", boxShadow: "0 2px 12px rgba(0,0,0,0.07)", marginBottom: "24px", overflow: "hidden" }}>
        <SectionHeader icon={LuBookOpen} title={isEdit ? "Course Details" : "New Course"} subtitle="Basic information and settings" />
        <div style={{ padding: "24px" }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: "0 16px" }}>

            <CFInput label="Title" required span2>
              <input id="cf-title" value={courseForm.title} onChange={(e) => handleCFChange("title", e.target.value)}
                placeholder="e.g. Certified Nutritionist Program" style={cfInputStyle} />
            </CFInput>

            <CFInput label="Type" required>
              <select value={courseForm.type} onChange={(e) => handleCFChange("type", e.target.value)} style={cfInputStyle}>
                <option value="long">Long Course</option>
                <option value="short">Short Course</option>
              </select>
            </CFInput>

            <CFInput label="Duration">
              <input value={courseForm.duration} onChange={(e) => handleCFChange("duration", e.target.value)} placeholder="e.g. 3 Months" style={cfInputStyle} />
            </CFInput>

            <CFInput label="Language">
              <input value={courseForm.language} onChange={(e) => handleCFChange("language", e.target.value)} placeholder="e.g. Hindi + English" style={cfInputStyle} />
            </CFInput>

            <CFInput label="Eligibility">
              <input value={courseForm.eligibility} onChange={(e) => handleCFChange("eligibility", e.target.value)} placeholder="e.g. 12th Pass" style={cfInputStyle} />
            </CFInput>

            <CFInput label="Fee (₹)" required>
              <input type="number" value={courseForm.fee} onChange={(e) => handleCFChange("fee", e.target.value)} placeholder="14999" style={cfInputStyle} />
            </CFInput>

            <CFInput label="Original Fee (₹)">
              <input type="number" value={courseForm.original_fee} onChange={(e) => handleCFChange("original_fee", e.target.value)} placeholder="24999 (strikethrough price)" style={cfInputStyle} />
            </CFInput>

            <CFInput label="Intro Video ID (YouTube)">
              <input
                value={courseForm.intro_video_id}
                onChange={(e) => {
                  let val = e.target.value.trim();
                  // Extract bare ID from full YouTube URL if pasted
                  try {
                    const url = new URL(val);
                    if (url.hostname === 'youtu.be') {
                      val = url.pathname.slice(1).split('/')[0];
                    } else {
                      const v = url.searchParams.get('v');
                      if (v) { val = v; }
                      else {
                        const parts = url.pathname.split('/');
                        const idx = parts.findIndex(p => p === 'embed' || p === 'shorts' || p === 'v');
                        if (idx !== -1 && parts[idx + 1]) val = parts[idx + 1];
                      }
                    }
                  } catch { /* not a URL, use as-is */ }
                  handleCFChange("intro_video_id", val);
                }}
                placeholder="e.g. xbnmuBPHofU (or paste a YouTube URL)"
                style={cfInputStyle}
              />
            </CFInput>

            <CFInput label="Sort Order">
              <input type="number" value={courseForm.sort_order} onChange={(e) => handleCFChange("sort_order", e.target.value)} placeholder="0 — lower = shown first" style={cfInputStyle} min="0" />
            </CFInput>

            <CFInput label="Options">
              <div style={{ display: "flex", flexDirection: "column", gap: "10px", paddingTop: "4px" }}>
                <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer", fontSize: "13px", fontWeight: 600, color: "#374151" }}>
                  <input type="checkbox" checked={courseForm.emi_enabled} onChange={(e) => handleCFChange("emi_enabled", e.target.checked)}
                    style={{ width: "15px", height: "15px", accentColor: "#1E8E3E", cursor: "pointer" }} />
                  EMI Available
                </label>
                <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer", fontSize: "13px", fontWeight: 600, color: "#374151" }}>
                  <input type="checkbox" checked={courseForm.is_active} onChange={(e) => handleCFChange("is_active", e.target.checked)}
                    style={{ width: "15px", height: "15px", accentColor: "#1E8E3E", cursor: "pointer" }} />
                  Active (visible on website)
                </label>
              </div>
            </CFInput>

            <CFInput label="Syllabus" span2>
              <textarea value={courseForm.syllabus} onChange={(e) => handleCFChange("syllabus", e.target.value)}
                placeholder="Course syllabus, topics covered, modules..." rows={5} style={{ ...cfInputStyle, resize: "vertical" }} />
            </CFInput>

            <CFInput label="Description" span2>
              <textarea value={courseForm.description} onChange={(e) => handleCFChange("description", e.target.value)}
                placeholder="Brief description shown on the listing page" rows={3} style={{ ...cfInputStyle, resize: "vertical" }} />
            </CFInput>
          </div>

          <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "8px", paddingTop: "16px", borderTop: "1px solid #f3f4f6" }}>
            <Button variant="light" onClick={() => navigate("/dashboard/course-management?tab=courses")} disabled={courseSaving}
              style={{ fontWeight: 600, borderRadius: "10px", border: "1px solid #e5e7eb" }}>Cancel</Button>
            <Button onClick={saveCourse} disabled={courseSaving}
              style={{ background: "#1E8E3E", border: "none", borderRadius: "10px", fontWeight: 700, padding: "8px 28px", minWidth: "140px" }}>
              {courseSaving
                ? "Saving..."
                : isEdit
                  ? "Update Course"
                  : pendingSections.length > 0
                    ? `Create Course + ${pendingSections.length} Section${pendingSections.length > 1 ? "s" : ""}${totalPendingLectures > 0 ? ` + ${totalPendingLectures} Lecture${totalPendingLectures > 1 ? "s" : ""}` : ""}`
                    : "Create Course"}
            </Button>
          </div>
        </div>
      </div>

      {/* ── Sections Card ── */}
      <div style={{ background: "#fff", borderRadius: "14px", boxShadow: "0 2px 12px rgba(0,0,0,0.07)", overflow: "hidden" }}>
        <SectionHeader icon={LuLayers}
          title="Sections & Lectures"
          subtitle={isEdit ? "Manage sections and video lectures" : "Add sections now — saved when you create the course"} />
        <div style={{ padding: "20px 24px" }}>

          {/* Toolbar */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
            <span style={{ fontWeight: 700, fontSize: "13.5px", color: "#374151" }}>
              {isEdit ? sections.length : pendingSections.length} Section{(isEdit ? sections.length : pendingSections.length) !== 1 ? "s" : ""}
              {!isEdit && pendingSections.length > 0 && (
                <span style={{ marginLeft: "8px", fontSize: "11px", fontWeight: 600, color: "#d97706", background: "#fffbeb", border: "1px solid #fde68a", borderRadius: "20px", padding: "2px 8px" }}>
                  queued — saved on course creation
                </span>
              )}
            </span>
            {!showSectionForm && (
              <button onClick={openAddSection}
                style={{ height: "36px", border: "none", borderRadius: "9px", padding: "0 16px", background: "#1E8E3E", color: "#fff", fontWeight: 700, fontSize: "13px", cursor: "pointer", display: "flex", alignItems: "center", gap: "6px" }}>
                <FaPlus size={10} /> Add Section
              </button>
            )}
          </div>

          {/* Section form */}
          {showSectionForm && (
            <div style={{ background: "#f8fafc", borderRadius: "10px", border: "1.5px solid #bbf7d0", padding: "18px", marginBottom: "16px" }}>
              <p style={{ margin: "0 0 14px", fontWeight: 700, fontSize: "13px", color: "#1E8E3E" }}>
                {editingSection ? "Edit Section" : "New Section"}
              </p>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 160px", gap: "0 14px" }}>
                <CFInput label="Section Title" required>
                  <input id="sf-title" value={sectionForm.title} onChange={(e) => handleSFChange("title", e.target.value)}
                    placeholder="e.g. Introduction to Nutrition" style={cfInputStyle} />
                </CFInput>
                <CFInput label="Sort Order">
                  <input type="number" value={sectionForm.sort_order} onChange={(e) => handleSFChange("sort_order", e.target.value)} placeholder="0" style={cfInputStyle} />
                </CFInput>
              </div>
              <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer", fontSize: "13px", fontWeight: 600, color: "#374151", marginBottom: "14px" }}>
                <input type="checkbox" checked={sectionForm.is_active} onChange={(e) => handleSFChange("is_active", e.target.checked)}
                  style={{ width: "15px", height: "15px", accentColor: "#1E8E3E", cursor: "pointer" }} />
                Active (visible to students)
              </label>
              <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end", paddingTop: "12px", borderTop: "1px solid #e5e7eb" }}>
                <Button variant="light" onClick={cancelSectionForm} disabled={sectionSaving}
                  style={{ fontWeight: 600, borderRadius: "9px", border: "1px solid #e5e7eb", fontSize: "13px" }}>Cancel</Button>
                <Button onClick={saveSection} disabled={sectionSaving}
                  style={{ background: "#1E8E3E", border: "none", borderRadius: "9px", fontWeight: 700, padding: "8px 22px", fontSize: "13px", minWidth: "120px" }}>
                  {sectionSaving ? "Saving…" : editingSection ? "Update Section" : "Add Section"}
                </Button>
              </div>
            </div>
          )}

          {/* Loading */}
          {isEdit && contentLoading && (
            <div style={{ textAlign: "center", padding: "40px" }}>
              <div className="spinner-border" style={{ color: "#1E8E3E", width: "2rem", height: "2rem" }} role="status" />
            </div>
          )}

          {/* Edit mode: sections from DB */}
          {isEdit && !contentLoading && (
            <>
              {sections.length === 0
                ? <EmptySections />
                : sections.map((sec) => renderSection(sec, sec.id, false))}

              {/* Unsectioned legacy lectures */}
              {unsectioned.length > 0 && (
                <div style={{ marginTop: "20px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "10px" }}>
                    <span style={{ fontSize: "12px", fontWeight: 700, color: "#9ca3af", textTransform: "uppercase", letterSpacing: "0.6px" }}>Unsectioned Lectures ({unsectioned.length})</span>
                    <span style={{ fontSize: "11px", color: "#9ca3af" }}>— assign these to a section by editing</span>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "7px" }}>
                    {unsectioned.map((lec, idx) => (
                      <LectureRow key={lec.id} lec={lec} index={idx}
                        onEdit={() => {}} onToggle={() => {}} onDelete={() => {}}
                        toggling={false} deleting={false} readOnly />
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {/* Create mode: pending sections */}
          {!isEdit && (
            pendingSections.length === 0
              ? <EmptySections />
              : pendingSections.map((ps) => renderSection(ps, ps._tid, true))
          )}
        </div>
      </div>
    </div>
  );
}

// ── Lecture row ────────────────────────────────────────────────────────────────
function LectureRow({ lec, index, onEdit, onToggle, onDelete, toggling, deleting, readOnly }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "10px", background: index % 2 === 0 ? "#fff" : "#fafcfa", borderRadius: "9px", border: "1px solid #edf1ee", padding: "10px 13px" }}>
      <div style={{ width: "24px", height: "24px", borderRadius: "7px", background: "#f0f9f3", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
        <span style={{ fontSize: "10px", fontWeight: 700, color: "#1E8E3E" }}>{index + 1}</span>
      </div>

      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{ margin: 0, fontWeight: 700, fontSize: "13px", color: "#111827", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{lec.title}</p>
        <div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "2px", flexWrap: "wrap" }}>
          <span style={{ fontSize: "11px", color: "#9ca3af", fontFamily: "monospace" }}>{lec.video_id}</span>
          {lec.duration_minutes && <span style={{ fontSize: "11px", color: "#6b7280" }}>{lec.duration_minutes} min</span>}
          {lec.ppt_url && (
            <a href={lec.ppt_url} target="_blank" rel="noopener noreferrer"
              style={{ display: "inline-flex", alignItems: "center", gap: "3px", fontSize: "11px", color: "#7c3aed", fontWeight: 600, textDecoration: "none" }}
              onClick={(e) => e.stopPropagation()}>
              <LuFileText size={10} /> PPT
            </a>
          )}
        </div>
      </div>

      <span style={{ fontSize: "11px", fontWeight: 700, padding: "2px 9px", borderRadius: "20px", flexShrink: 0,
        background: lec.is_active ? "#f0fdf4" : "#fef2f2",
        color: lec.is_active ? "#16a34a" : "#ef4444",
        border: `1px solid ${lec.is_active ? "#bbf7d0" : "#fecaca"}` }}>
        {lec.is_active ? "Active" : "Hidden"}
      </span>

      {!readOnly && (
        <div style={{ display: "flex", gap: "5px", flexShrink: 0 }}>
          <ActionBtn onClick={onEdit} title="Edit" bg="#f0fdf4">
            <FaEdit style={{ color: "#16a34a", fontSize: "11px" }} />
          </ActionBtn>
          <ActionBtn onClick={onToggle} title={lec.is_active ? "Hide" : "Show"} bg="#f0f4ff" disabled={toggling}>
            {toggling
              ? <span className="spinner-border spinner-border-sm" style={{ color: "#4f46e5", width: "11px", height: "11px" }} />
              : lec.is_active ? <FaToggleOn style={{ color: "#4f46e5", fontSize: "12px" }} /> : <FaToggleOff style={{ color: "#9ca3af", fontSize: "12px" }} />}
          </ActionBtn>
          <ActionBtn onClick={onDelete} title="Delete" bg="#fef2f2" disabled={deleting}>
            {deleting
              ? <span className="spinner-border spinner-border-sm" style={{ color: "#ef4444", width: "11px", height: "11px" }} />
              : <FaTrash style={{ color: "#ef4444", fontSize: "10px" }} />}
          </ActionBtn>
        </div>
      )}
    </div>
  );
}

// ── Pending lecture row (create mode) ─────────────────────────────────────────
function PendingLectureRow({ lec, index, onEdit, onRemove }) {
  const form = lec.form || lec;
  const file = lec.file;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "10px", background: index % 2 === 0 ? "#fff" : "#fafcfa", borderRadius: "9px", border: "1px solid #fde68a", padding: "10px 13px" }}>
      <div style={{ width: "24px", height: "24px", borderRadius: "7px", background: "#fffbeb", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
        <span style={{ fontSize: "10px", fontWeight: 700, color: "#d97706" }}>{index + 1}</span>
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{ margin: 0, fontWeight: 700, fontSize: "13px", color: "#111827", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{form.title}</p>
        <div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "2px", flexWrap: "wrap" }}>
          <span style={{ fontSize: "11px", color: "#9ca3af", fontFamily: "monospace" }}>{form.video_id}</span>
          {form.duration_minutes && <span style={{ fontSize: "11px", color: "#6b7280" }}>{form.duration_minutes} min</span>}
          {file
            ? <span style={{ fontSize: "11px", color: "#7c3aed", fontWeight: 600, display: "inline-flex", alignItems: "center", gap: "3px" }}><LuFileText size={10} /> {file.name}</span>
            : form.ppt_url
              ? <span style={{ fontSize: "11px", color: "#7c3aed", fontWeight: 600, display: "inline-flex", alignItems: "center", gap: "3px" }}><LuFileText size={10} /> PPT linked</span>
              : null}
        </div>
      </div>
      <span style={{ fontSize: "11px", fontWeight: 700, padding: "2px 9px", borderRadius: "20px", background: "#fffbeb", color: "#d97706", border: "1px solid #fde68a", flexShrink: 0 }}>Queued</span>
      <div style={{ display: "flex", gap: "5px", flexShrink: 0 }}>
        <ActionBtn onClick={onEdit} title="Edit" bg="#f0fdf4"><FaEdit style={{ color: "#16a34a", fontSize: "11px" }} /></ActionBtn>
        <ActionBtn onClick={onRemove} title="Remove" bg="#fef2f2"><FaTrash style={{ color: "#ef4444", fontSize: "10px" }} /></ActionBtn>
      </div>
    </div>
  );
}

// ── Empty sections placeholder ─────────────────────────────────────────────────
function EmptySections() {
  return (
    <div style={{ textAlign: "center", padding: "40px 20px", border: "1px dashed #d1fae5", borderRadius: "12px" }}>
      <div style={{ fontSize: "36px", marginBottom: "10px" }}>📚</div>
      <p style={{ fontWeight: 700, color: "#374151", margin: "0 0 4px" }}>No sections yet</p>
      <p style={{ fontSize: "13px", color: "#9ca3af", margin: 0 }}>Click "Add Section" to create the first section, then add lectures inside it.</p>
    </div>
  );
}
