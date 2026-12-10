import { useState, useEffect, useRef } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Button } from "react-bootstrap";
import { FaArrowLeft, FaEdit, FaTrash, FaPlus, FaToggleOn, FaToggleOff, FaGripVertical, FaUpload, FaTimes } from "react-icons/fa";
import { LuBookOpen, LuVideo, LuFileText } from "react-icons/lu";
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
  padding: "10px 14px", fontSize: "13px", outline: "none", color: "#111827",
  background: "#fff",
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
      style={{ width: "32px", height: "32px", borderRadius: "8px", background: disabled ? "#f3f4f6" : bg, display: "flex", alignItems: "center", justifyContent: "center", cursor: disabled ? "not-allowed" : "pointer", opacity: disabled ? 0.5 : 1, transition: "transform 0.2s", flexShrink: 0 }}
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
  intro_video_id: "", is_active: true,
};

const BLANK_LECTURE = {
  title: "", video_id: "", ppt_url: "", short_description: "",
  duration_minutes: "", sort_order: "", is_active: true,
};

// ═════════════════════════════════════════════════════════════════════════════
//  MAIN COMPONENT
// ═════════════════════════════════════════════════════════════════════════════
export default function CourseForm() {
  const navigate = useNavigate();
  const { id } = useParams(); // present for edit mode
  const isEdit = Boolean(id);

  // ── Course form state ──────────────────────────────────────────────────────
  const [courseForm, setCourseForm] = useState(BLANK_COURSE);
  const [courseLoading, setCourseLoading] = useState(isEdit);
  const [courseSaving, setCourseSaving] = useState(false);

  // ── Saved lectures (edit mode) ─────────────────────────────────────────────
  const [lectures, setLectures] = useState([]);
  const [lecturesLoading, setLecturesLoading] = useState(false);

  // ── Pending lectures queue (create mode — not yet in DB) ──────────────────
  const [pendingLectures, setPendingLectures] = useState([]); // [{_tid, form, file}]

  // ── Lecture form state (shared inline form) ────────────────────────────────
  const [showLectureForm, setShowLectureForm] = useState(false);
  const [editingLecture, setEditingLecture] = useState(null); // has ._tid for pending rows
  const [lectureForm, setLectureForm] = useState(BLANK_LECTURE);
  const [pptFile, setPptFile] = useState(null);
  const [lectureSaving, setLectureSaving] = useState(false);
  const [deletingLectureId, setDeletingLectureId] = useState(null);
  const [togglingLectureId, setTogglingLectureId] = useState(null);
  const pptFileRef = useRef(null);

  // ── Load course in edit mode ───────────────────────────────────────────────
  useEffect(() => {
    if (!isEdit) return;
    setCourseLoading(true);
    courseService.getCourse(id)
      .then((res) => {
        const c = res?.data?.data;
        if (!c) { toast.error("Course not found."); navigate("/dashboard/course-management"); return; }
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
        });
      })
      .catch(() => toast.error("Failed to load course."))
      .finally(() => setCourseLoading(false));
  }, [id, isEdit]);

  // ── Load lectures in edit mode ─────────────────────────────────────────────
  useEffect(() => {
    if (!isEdit) return;
    fetchLectures();
  }, [id, isEdit]);

  const fetchLectures = () => {
    setLecturesLoading(true);
    courseService.listLectures(id)
      .then((res) => setLectures(res?.data?.data || []))
      .catch(() => toast.error("Failed to load lectures."))
      .finally(() => setLecturesLoading(false));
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
    };
    try {
      if (isEdit) {
        await courseService.updateCourse(id, payload);
        toast.success("Course updated.");
      } else {
        const res = await courseService.createCourse(payload);
        const newId = res?.data?.data?.id;
        // Save any pending lectures one by one
        for (const pl of pendingLectures) {
          try {
            await courseService.createLecture(newId, buildLectureFd(pl.form, pl.file));
          } catch {
            toast.error(`Failed to save lecture "${pl.form.title}".`);
          }
        }
        const count = pendingLectures.length;
        toast.success(`Course created${count ? ` with ${count} lecture${count > 1 ? "s" : ""}` : ""}.`);
        navigate(`/dashboard/course-management/${newId}/edit`);
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to save course.");
    } finally {
      setCourseSaving(false);
    }
  };

  // ── Lecture form helpers ───────────────────────────────────────────────────
  const handleLFChange = (field, value) => setLectureForm((p) => ({ ...p, [field]: value }));

  const openAddLecture = () => {
    setEditingLecture(null);
    setLectureForm(BLANK_LECTURE);
    setPptFile(null);
    if (pptFileRef.current) pptFileRef.current.value = "";
    setShowLectureForm(true);
    setTimeout(() => document.getElementById("lf-title")?.focus(), 50);
  };

  const openEditLecture = (lec) => {
    setEditingLecture(lec);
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
    setTimeout(() => document.getElementById("lf-title")?.focus(), 50);
  };

  const cancelLectureForm = () => {
    setShowLectureForm(false);
    setEditingLecture(null);
    setPptFile(null);
    if (pptFileRef.current) pptFileRef.current.value = "";
  };

  // Just validates + stores the file; no upload yet
  const handlePptFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const allowed = ["application/pdf", "application/vnd.ms-powerpoint", "application/vnd.openxmlformats-officedocument.presentationml.presentation"];
    if (!allowed.includes(file.type)) {
      toast.error("Only PDF, PPT or PPTX files are allowed.");
      e.target.value = "";
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      toast.error("File must be under 20 MB.");
      e.target.value = "";
      return;
    }
    setPptFile(file);
    // Clear any manually-typed URL since the new file will replace it
    handleLFChange("ppt_url", "");
  };

  const saveLecture = async () => {
    if (!lectureForm.title.trim()) { toast.error("Lecture title is required."); return; }
    if (!lectureForm.video_id.trim()) { toast.error("Video ID is required."); return; }

    if (!isEdit) {
      // Create mode — queue locally, no API call yet
      if (editingLecture?._tid) {
        setPendingLectures((p) => p.map((pl) =>
          pl._tid === editingLecture._tid ? { ...pl, form: { ...lectureForm }, file: pptFile ?? pl.file } : pl
        ));
      } else {
        setPendingLectures((p) => [...p, { _tid: Date.now().toString(), form: { ...lectureForm }, file: pptFile }]);
      }
      toast.success(editingLecture ? "Lecture updated." : "Lecture added to queue.");
      setShowLectureForm(false);
      setEditingLecture(null);
      setPptFile(null);
      if (pptFileRef.current) pptFileRef.current.value = "";
      return;
    }

    // Edit mode — save to API immediately
    setLectureSaving(true);
    try {
      await (editingLecture
        ? courseService.updateLecture(id, editingLecture.id, buildLectureFd(lectureForm, pptFile))
        : courseService.createLecture(id, buildLectureFd(lectureForm, pptFile)));
      toast.success(editingLecture ? "Lecture updated." : "Lecture added.");
      setShowLectureForm(false);
      setEditingLecture(null);
      setPptFile(null);
      if (pptFileRef.current) pptFileRef.current.value = "";
      fetchLectures();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to save lecture.");
    } finally {
      setLectureSaving(false);
    }
  };

  // Open edit for a pending (not-yet-saved) lecture
  const openEditPending = (pl) => {
    setEditingLecture({ _tid: pl._tid });
    setLectureForm({ ...pl.form });
    setPptFile(pl.file);
    if (pptFileRef.current) pptFileRef.current.value = "";
    setShowLectureForm(true);
    setTimeout(() => document.getElementById("lf-title")?.focus(), 50);
  };

  const removePending = (tid) => setPendingLectures((p) => p.filter((pl) => pl._tid !== tid));

  const handleToggleLecture = (lec) => {
    setTogglingLectureId(lec.id);
    courseService.toggleLecture(id, lec.id)
      .then(() => { toast.success("Lecture status updated."); fetchLectures(); })
      .catch(() => toast.error("Failed to toggle lecture."))
      .finally(() => setTogglingLectureId(null));
  };

  const handleDeleteLecture = (lec) => {
    if (!window.confirm(`Delete lecture "${lec.title}"? This cannot be undone.`)) return;
    setDeletingLectureId(lec.id);
    courseService.deleteLecture(id, lec.id)
      .then(() => { toast.success("Lecture deleted."); fetchLectures(); })
      .catch(() => toast.error("Failed to delete lecture."))
      .finally(() => setDeletingLectureId(null));
  };

  // ── Render ─────────────────────────────────────────────────────────────────
  if (courseLoading) {
    return (
      <div style={{ textAlign: "center", padding: "80px 0" }}>
        <div className="spinner-border" style={{ color: "#1E8E3E", width: "2.5rem", height: "2.5rem" }} role="status" />
        <p style={{ marginTop: "16px", color: "#999", fontSize: "14px" }}>Loading course...</p>
      </div>
    );
  }

  return (
    <div style={{ padding: "0 0 60px" }}>

      {/* ── Page header ─── */}
      <div style={{ display: "flex", alignItems: "center", gap: "14px", marginBottom: "24px" }}>
        <button onClick={() => navigate("/dashboard/course-management")}
          style={{ width: "38px", height: "38px", borderRadius: "10px", border: "1px solid #e5e7eb", background: "#fff", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, boxShadow: "0 1px 4px rgba(0,0,0,0.06)" }}>
          <FaArrowLeft size={14} color="#6b7280" />
        </button>
        <div>
          <h4 style={{ margin: 0, fontWeight: 800, fontSize: "18px", color: "#111827" }}>
            {isEdit ? `Edit Course` : "Add New Course"}
          </h4>
          <p style={{ margin: 0, fontSize: "12.5px", color: "#9ca3af" }}>
            {isEdit ? "Update course details and manage lectures" : "Fill in course details to create a new course"}
          </p>
        </div>
      </div>

      {/* ── Course Details Card ─── */}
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
              <input value={courseForm.duration} onChange={(e) => handleCFChange("duration", e.target.value)}
                placeholder="e.g. 3 Months" style={cfInputStyle} />
            </CFInput>

            <CFInput label="Language">
              <input value={courseForm.language} onChange={(e) => handleCFChange("language", e.target.value)}
                placeholder="e.g. Hindi + English" style={cfInputStyle} />
            </CFInput>

            <CFInput label="Eligibility">
              <input value={courseForm.eligibility} onChange={(e) => handleCFChange("eligibility", e.target.value)}
                placeholder="e.g. 12th Pass" style={cfInputStyle} />
            </CFInput>

            <CFInput label="Fee (₹)" required>
              <input type="number" value={courseForm.fee} onChange={(e) => handleCFChange("fee", e.target.value)}
                placeholder="14999" style={cfInputStyle} />
            </CFInput>

            <CFInput label="Original Fee (₹)">
              <input type="number" value={courseForm.original_fee} onChange={(e) => handleCFChange("original_fee", e.target.value)}
                placeholder="24999 (strikethrough price)" style={cfInputStyle} />
            </CFInput>

            <CFInput label="Intro Video ID (YouTube)">
              <input value={courseForm.intro_video_id} onChange={(e) => handleCFChange("intro_video_id", e.target.value)}
                placeholder="e.g. xbnmuBPHofU" style={cfInputStyle} />
            </CFInput>

            <CFInput label="Options">
              <div style={{ display: "flex", flexDirection: "column", gap: "10px", paddingTop: "4px" }}>
                <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer", fontSize: "13px", fontWeight: 600, color: "#374151" }}>
                  <input type="checkbox" checked={courseForm.emi_enabled} onChange={(e) => handleCFChange("emi_enabled", e.target.checked)}
                    style={{ width: "16px", height: "16px", accentColor: "#1E8E3E", cursor: "pointer" }} />
                  EMI Available
                </label>
                <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer", fontSize: "13px", fontWeight: 600, color: "#374151" }}>
                  <input type="checkbox" checked={courseForm.is_active} onChange={(e) => handleCFChange("is_active", e.target.checked)}
                    style={{ width: "16px", height: "16px", accentColor: "#1E8E3E", cursor: "pointer" }} />
                  Active (visible on website)
                </label>
              </div>
            </CFInput>

            <CFInput label="Syllabus" span2>
              <textarea value={courseForm.syllabus} onChange={(e) => handleCFChange("syllabus", e.target.value)}
                placeholder="Course syllabus, topics covered, modules..." rows={5}
                style={{ ...cfInputStyle, resize: "vertical" }} />
            </CFInput>

            <CFInput label="Description" span2>
              <textarea value={courseForm.description} onChange={(e) => handleCFChange("description", e.target.value)}
                placeholder="Brief description shown on the listing page" rows={3}
                style={{ ...cfInputStyle, resize: "vertical" }} />
            </CFInput>

          </div>

          <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "8px", paddingTop: "16px", borderTop: "1px solid #f3f4f6" }}>
            <Button variant="light" onClick={() => navigate("/dashboard/course-management")} disabled={courseSaving}
              style={{ fontWeight: 600, borderRadius: "10px", border: "1px solid #e5e7eb" }}>
              Cancel
            </Button>
            <Button onClick={saveCourse} disabled={courseSaving}
              style={{ background: "#1E8E3E", border: "none", borderRadius: "10px", fontWeight: 700, padding: "8px 28px", minWidth: "140px" }}>
              {courseSaving
                ? "Saving..."
                : isEdit
                  ? "Update Course"
                  : pendingLectures.length > 0
                    ? `Create Course + ${pendingLectures.length} Lecture${pendingLectures.length > 1 ? "s" : ""}`
                    : "Create Course"}
            </Button>
          </div>
        </div>
      </div>

      {/* ── Lectures Section ─── */}
      <div style={{ background: "#fff", borderRadius: "14px", boxShadow: "0 2px 12px rgba(0,0,0,0.07)", overflow: "hidden" }}>
        <SectionHeader icon={LuVideo}
          title="Lectures"
          subtitle={isEdit ? "Manage video lectures for this course" : "Add lectures now — they'll be saved when you create the course"} />
        <div style={{ padding: "20px 24px" }}>

          {/* Toolbar */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
            <span style={{ fontWeight: 700, fontSize: "13.5px", color: "#374151" }}>
              {isEdit ? lectures.length : pendingLectures.length} Lecture{(isEdit ? lectures.length : pendingLectures.length) !== 1 ? "s" : ""}
              {!isEdit && pendingLectures.length > 0 && (
                <span style={{ marginLeft: "8px", fontSize: "11px", fontWeight: 600, color: "#d97706", background: "#fffbeb", border: "1px solid #fde68a", borderRadius: "20px", padding: "2px 8px" }}>
                  queued — will save on course creation
                </span>
              )}
            </span>
            {!showLectureForm && (
              <button onClick={openAddLecture}
                style={{ height: "38px", border: "none", borderRadius: "10px", padding: "0 18px", background: "#1E8E3E", color: "#fff", fontWeight: 700, fontSize: "13px", cursor: "pointer", display: "flex", alignItems: "center", gap: "7px" }}>
                <FaPlus size={11} /> Add Lecture
              </button>
            )}
          </div>

            {/* Inline lecture form */}
            {showLectureForm && (
              <div style={{ background: "#f8fafc", borderRadius: "12px", border: "1.5px solid #bbf7d0", padding: "20px", marginBottom: "16px" }}>
                <p style={{ margin: "0 0 16px", fontWeight: 700, fontSize: "13.5px", color: "#1E8E3E" }}>
                  {editingLecture ? "Edit Lecture" : "New Lecture"}
                </p>

                {/* hidden file input */}
                <input ref={pptFileRef} type="file" accept=".pdf,.ppt,.pptx" style={{ display: "none" }} onChange={handlePptFileSelect} />

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0 16px" }}>

                  {/* Row 1 — Title (full width) */}
                  <CFInput label="Title" required span2>
                    <input id="lf-title" value={lectureForm.title} onChange={(e) => handleLFChange("title", e.target.value)}
                      placeholder="e.g. Introduction to Nutrition" style={cfInputStyle} />
                  </CFInput>

                  {/* Row 2 — Video ID | Duration */}
                  <CFInput label="Video ID (YouTube)" required>
                    <input value={lectureForm.video_id} onChange={(e) => handleLFChange("video_id", e.target.value)}
                      placeholder="e.g. xbnmuBPHofU" style={cfInputStyle} />
                  </CFInput>
                  <CFInput label="Duration (minutes)">
                    <input type="number" value={lectureForm.duration_minutes} onChange={(e) => handleLFChange("duration_minutes", e.target.value)}
                      placeholder="e.g. 45" style={cfInputStyle} />
                  </CFInput>

                  {/* Row 3 — PPT upload (full width, styled like an input) */}
                  <CFInput label="PPT / Slides (PDF, PPT, PPTX — optional)" span2>
                    <div style={{ ...cfInputStyle, padding: "0", display: "flex", alignItems: "center", overflow: "hidden", cursor: "pointer" }}
                      onClick={() => !pptFile && !lectureForm.ppt_url && pptFileRef.current?.click()}>
                      {/* icon */}
                      <div style={{ width: "42px", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, borderRight: "1px solid #e5e7eb", alignSelf: "stretch" }}>
                        <LuFileText size={15} color={pptFile ? "#2563eb" : lectureForm.ppt_url ? "#16a34a" : "#9ca3af"} />
                      </div>
                      {/* label / filename */}
                      <span style={{ flex: 1, padding: "10px 12px", fontSize: "13px", color: pptFile ? "#1d4ed8" : lectureForm.ppt_url ? "#16a34a" : "#9ca3af", fontWeight: pptFile || lectureForm.ppt_url ? 600 : 400, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {pptFile
                          ? `${pptFile.name}  (${(pptFile.size / 1024 / 1024).toFixed(1)} MB)`
                          : lectureForm.ppt_url
                            ? lectureForm.ppt_url
                            : "No file chosen"}
                      </span>
                      {/* action buttons */}
                      {(pptFile || lectureForm.ppt_url) ? (
                        <div style={{ display: "flex", alignItems: "center", gap: "1px", paddingRight: "6px", flexShrink: 0 }}>
                          <button type="button" onClick={(e) => { e.stopPropagation(); pptFileRef.current?.click(); }}
                            style={{ height: "30px", padding: "0 10px", border: "1px solid #e5e7eb", borderRadius: "7px", background: "#fff", fontSize: "11.5px", fontWeight: 700, color: "#374151", cursor: "pointer" }}>
                            Replace
                          </button>
                          <button type="button" onClick={(e) => { e.stopPropagation(); setPptFile(null); handleLFChange("ppt_url", ""); if (pptFileRef.current) pptFileRef.current.value = ""; }}
                            style={{ width: "30px", height: "30px", border: "1px solid #fecaca", borderRadius: "7px", background: "#fef2f2", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", marginLeft: "4px" }}>
                            <FaTimes size={10} color="#ef4444" />
                          </button>
                        </div>
                      ) : (
                        <button type="button" onClick={(e) => { e.stopPropagation(); pptFileRef.current?.click(); }}
                          style={{ height: "30px", padding: "0 14px", marginRight: "6px", border: "1px solid #e5e7eb", borderRadius: "7px", background: "#fff", fontSize: "11.5px", fontWeight: 700, color: "#374151", cursor: "pointer", display: "flex", alignItems: "center", gap: "5px", flexShrink: 0 }}>
                          <FaUpload size={10} /> Browse
                        </button>
                      )}
                    </div>
                    {pptFile && (
                      <p style={{ margin: "5px 0 0", fontSize: "11px", color: "#6b7280" }}>Will upload to server when you save this lecture.</p>
                    )}
                  </CFInput>

                  {/* Row 4 — Sort Order | Active */}
                  <CFInput label="Sort Order">
                    <input type="number" value={lectureForm.sort_order} onChange={(e) => handleLFChange("sort_order", e.target.value)}
                      placeholder="0" style={cfInputStyle} />
                  </CFInput>
                  <CFInput label="Visibility">
                    <div style={{ ...cfInputStyle, display: "flex", alignItems: "center" }}>
                      <label style={{ display: "flex", alignItems: "center", gap: "10px", cursor: "pointer", margin: 0, width: "100%" }}>
                        <input type="checkbox" checked={lectureForm.is_active} onChange={(e) => handleLFChange("is_active", e.target.checked)}
                          style={{ width: "16px", height: "16px", accentColor: "#1E8E3E", cursor: "pointer", flexShrink: 0 }} />
                        <span style={{ fontSize: "13px", fontWeight: 600, color: "#374151" }}>Visible to students</span>
                      </label>
                    </div>
                  </CFInput>

                  {/* Row 5 — Short Description (full width) */}
                  <CFInput label="Short Description" span2>
                    <textarea value={lectureForm.short_description} onChange={(e) => handleLFChange("short_description", e.target.value)}
                      placeholder="What students will learn in this lecture..." rows={2}
                      style={{ ...cfInputStyle, resize: "vertical" }} />
                  </CFInput>

                </div>

                <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end", marginTop: "8px", paddingTop: "16px", borderTop: "1px solid #e5e7eb" }}>
                  <Button variant="light" onClick={cancelLectureForm} disabled={lectureSaving}
                    style={{ fontWeight: 600, borderRadius: "10px", border: "1px solid #e5e7eb", fontSize: "13px" }}>
                    Cancel
                  </Button>
                  <Button onClick={saveLecture} disabled={lectureSaving}
                    style={{ background: "#1E8E3E", border: "none", borderRadius: "10px", fontWeight: 700, padding: "8px 24px", fontSize: "13px", minWidth: "130px" }}>
                    {lectureSaving
                      ? (pptFile ? "Uploading & Saving…" : "Saving…")
                      : editingLecture ? "Update Lecture" : "Add Lecture"}
                  </Button>
                </div>
              </div>
            )}

            {/* Lectures list */}
            {isEdit ? (
              lecturesLoading ? (
                <div style={{ textAlign: "center", padding: "40px" }}>
                  <div className="spinner-border" style={{ color: "#1E8E3E", width: "2rem", height: "2rem" }} role="status" />
                </div>
              ) : lectures.length === 0 ? (
                <EmptyLectures />
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  {lectures.map((lec, idx) => (
                    <LectureRow key={lec.id} lec={lec} index={idx}
                      onEdit={openEditLecture} onToggle={handleToggleLecture} onDelete={handleDeleteLecture}
                      toggling={togglingLectureId === lec.id} deleting={deletingLectureId === lec.id} />
                  ))}
                </div>
              )
            ) : (
              pendingLectures.length === 0 ? (
                <EmptyLectures />
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  {pendingLectures.map((pl, idx) => (
                    <PendingLectureRow key={pl._tid} pl={pl} index={idx}
                      onEdit={() => openEditPending(pl)}
                      onRemove={() => removePending(pl._tid)} />
                  ))}
                </div>
              )
            )}
          </div>
        </div>
    </div>
  );
}

// ── Lecture row ────────────────────────────────────────────────────────────────
function LectureRow({ lec, index, onEdit, onToggle, onDelete, toggling, deleting }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "12px", background: index % 2 === 0 ? "#fff" : "#fafcfa", borderRadius: "10px", border: "1px solid #edf1ee", padding: "12px 14px", transition: "box-shadow 0.2s" }}
      onMouseEnter={(e) => (e.currentTarget.style.boxShadow = "0 2px 10px rgba(0,0,0,0.07)")}
      onMouseLeave={(e) => (e.currentTarget.style.boxShadow = "none")}>

      <FaGripVertical size={12} color="#d1d5db" style={{ flexShrink: 0 }} />

      <div style={{ width: "26px", height: "26px", borderRadius: "8px", background: "#f0f9f3", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
        <span style={{ fontSize: "11px", fontWeight: 700, color: "#1E8E3E" }}>{index + 1}</span>
      </div>

      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{ margin: 0, fontWeight: 700, fontSize: "13px", color: "#111827", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{lec.title}</p>
        <div style={{ display: "flex", alignItems: "center", gap: "10px", marginTop: "2px", flexWrap: "wrap" }}>
          <span style={{ fontSize: "11px", color: "#9ca3af", fontFamily: "monospace" }}>{lec.video_id}</span>
          {lec.duration_minutes && (
            <span style={{ fontSize: "11px", color: "#6b7280" }}>{lec.duration_minutes} min</span>
          )}
          {lec.ppt_url && (
            <a href={lec.ppt_url} target="_blank" rel="noopener noreferrer"
              title="View PPT / Slides"
              style={{ display: "inline-flex", alignItems: "center", gap: "3px", fontSize: "11px", color: "#7c3aed", fontWeight: 600, textDecoration: "none" }}
              onClick={(e) => e.stopPropagation()}>
              <LuFileText size={11} /> PPT
            </a>
          )}
          {lec.short_description && (
            <span style={{ fontSize: "11px", color: "#9ca3af", maxWidth: "280px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              {lec.short_description}
            </span>
          )}
        </div>
      </div>

      <span style={{ fontSize: "11px", fontWeight: 700, padding: "2px 10px", borderRadius: "20px", flexShrink: 0,
        background: lec.is_active ? "#f0fdf4" : "#fef2f2",
        color: lec.is_active ? "#16a34a" : "#ef4444",
        border: `1px solid ${lec.is_active ? "#bbf7d0" : "#fecaca"}` }}>
        {lec.is_active ? "Active" : "Hidden"}
      </span>

      <div style={{ display: "flex", gap: "6px", flexShrink: 0 }}>
        <ActionBtn onClick={() => onEdit(lec)} title="Edit" bg="#f0fdf4">
          <FaEdit style={{ color: "#16a34a", fontSize: "12px" }} />
        </ActionBtn>
        <ActionBtn onClick={() => onToggle(lec)} title={lec.is_active ? "Hide" : "Show"} bg="#f0f4ff" disabled={toggling}>
          {toggling
            ? <span className="spinner-border spinner-border-sm" style={{ color: "#4f46e5", width: "12px", height: "12px" }} />
            : lec.is_active
              ? <FaToggleOn style={{ color: "#4f46e5", fontSize: "13px" }} />
              : <FaToggleOff style={{ color: "#9ca3af", fontSize: "13px" }} />}
        </ActionBtn>
        <ActionBtn onClick={() => onDelete(lec)} title="Delete" bg="#fef2f2" disabled={deleting}>
          {deleting
            ? <span className="spinner-border spinner-border-sm" style={{ color: "#ef4444", width: "12px", height: "12px" }} />
            : <FaTrash style={{ color: "#ef4444", fontSize: "11px" }} />}
        </ActionBtn>
      </div>
    </div>
  );
}

// ── Empty lectures placeholder ─────────────────────────────────────────────────
function EmptyLectures() {
  return (
    <div style={{ textAlign: "center", padding: "40px 20px", border: "1px dashed #d1fae5", borderRadius: "12px" }}>
      <div style={{ fontSize: "36px", marginBottom: "10px" }}>🎬</div>
      <p style={{ fontWeight: 700, color: "#374151", margin: "0 0 4px" }}>No lectures yet</p>
      <p style={{ fontSize: "13px", color: "#9ca3af", margin: 0 }}>Click "Add Lecture" to add the first video lecture.</p>
    </div>
  );
}

// ── Pending lecture row (create mode — not yet saved) ─────────────────────────
function PendingLectureRow({ pl, index, onEdit, onRemove }) {
  const { form, file } = pl;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "12px", background: index % 2 === 0 ? "#fff" : "#fafcfa", borderRadius: "10px", border: "1px solid #fde68a", padding: "12px 14px" }}>
      <div style={{ width: "26px", height: "26px", borderRadius: "8px", background: "#fffbeb", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
        <span style={{ fontSize: "11px", fontWeight: 700, color: "#d97706" }}>{index + 1}</span>
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{ margin: 0, fontWeight: 700, fontSize: "13px", color: "#111827", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{form.title}</p>
        <div style={{ display: "flex", alignItems: "center", gap: "10px", marginTop: "2px", flexWrap: "wrap" }}>
          <span style={{ fontSize: "11px", color: "#9ca3af", fontFamily: "monospace" }}>{form.video_id}</span>
          {form.duration_minutes && <span style={{ fontSize: "11px", color: "#6b7280" }}>{form.duration_minutes} min</span>}
          {file
            ? <span style={{ fontSize: "11px", color: "#7c3aed", fontWeight: 600, display: "inline-flex", alignItems: "center", gap: "3px" }}><LuFileText size={11} /> {file.name}</span>
            : form.ppt_url
              ? <span style={{ fontSize: "11px", color: "#7c3aed", fontWeight: 600, display: "inline-flex", alignItems: "center", gap: "3px" }}><LuFileText size={11} /> PPT linked</span>
              : null}
        </div>
      </div>
      <span style={{ fontSize: "11px", fontWeight: 700, padding: "2px 10px", borderRadius: "20px", flexShrink: 0, background: "#fffbeb", color: "#d97706", border: "1px solid #fde68a" }}>Queued</span>
      <div style={{ display: "flex", gap: "6px", flexShrink: 0 }}>
        <ActionBtn onClick={onEdit} title="Edit" bg="#f0fdf4">
          <FaEdit style={{ color: "#16a34a", fontSize: "12px" }} />
        </ActionBtn>
        <ActionBtn onClick={onRemove} title="Remove" bg="#fef2f2">
          <FaTrash style={{ color: "#ef4444", fontSize: "11px" }} />
        </ActionBtn>
      </div>
    </div>
  );
}
