"use client";

import React, { useState, useRef } from "react";
import { CVData } from "../types/cv";

interface ChatMessage {
  sender: "user" | "ai";
  text: string;
}

export default function Home() {
  // Input form state
  const [file, setFile] = useState<File | null>(null);
  const [position, setPosition] = useState("");
  const [language, setLanguage] = useState("Turkish");
  const [pages, setPages] = useState("Free");
  const [notes, setNotes] = useState("");

  // UI flow and results state
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [cvData, setCvData] = useState<CVData | null>(null);
  
  // Sidebar tabs: "setup" (config/inputs) or "chat" (revisions)
  const [activeTab, setActiveTab] = useState<"setup" | "chat">("setup");

  // Chat/revision state
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [userMessage, setUserMessage] = useState("");
  const [chatLoading, setChatLoading] = useState(false);

  // CV Presentation state
  const [cvStyle, setCvStyle] = useState<"sans" | "serif" | "compact">("sans");
  const [cvColor, setCvColor] = useState("#1e3a8a"); // Default Royal Blue

  // Drag and drop state
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const colors = [
    { name: "Royal Blue", value: "#1e3a8a" },
    { name: "Teal", value: "#0f766e" },
    { name: "Charcoal", value: "#111827" },
    { name: "Burgundy", value: "#7f1d1d" },
    { name: "Forest Green", value: "#064e3b" },
  ];

  // Drag handlers
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const droppedFile = e.dataTransfer.files[0];
      if (droppedFile.type === "application/pdf") {
        setFile(droppedFile);
        setError("");
      } else {
        setError("Lütfen sadece PDF formatında dosya yükleyin.");
      }
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selectedFile = e.target.files[0];
      if (selectedFile.type === "application/pdf") {
        setFile(selectedFile);
        setError("");
      } else {
        setError("Lütfen sadece PDF formatında dosya yükleyin.");
      }
    }
  };

  const handleUploadZoneClick = () => {
    fileInputRef.current?.click();
  };

  // Submit initial CV for optimization
  const handleOptimize = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError("Lütfen bir CV dosyası yükleyin.");
      return;
    }
    if (!position.trim()) {
      setError("Lütfen başvuru yapılacak pozisyonu yazın.");
      return;
    }

    setLoading(true);
    setError("");
    setCvData(null);
    setChatHistory([]);

    const formData = new FormData();
    formData.append("file", file);
    formData.append("position", position);
    formData.append("language", language);
    formData.append("pages", pages);
    formData.append("notes", notes);

    try {
      const response = await fetch("/api/optimize", {
        method: "POST",
        body: formData,
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "CV optimize edilirken bir hata oluştu.");
      }

      setCvData(data.cvData);
      setActiveTab("chat"); // Auto-switch to chat/revisions tab
      setChatHistory([
        {
          sender: "ai",
          text: `Merhaba! CV'nizi başarıyla analiz ettim ve "${position}" pozisyonuna, ${language === "Turkish" ? "Türkçe" : language} dilinde ve ATS uyumlu olacak şekilde optimize ettim. Sağ tarafta önizlemesini görebilirsiniz. \n\nDeğiştirmek veya eklemek istediğiniz yerler olursa, buradan bana yazabilirsiniz!`,
        },
      ]);
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : "Bilinmeyen bir hata oluştu.";
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  // Send follow-up chat message for revisions
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userMessage.trim() || !cvData || chatLoading) return;

    const messageText = userMessage;
    setUserMessage("");
    setChatHistory((prev) => [...prev, { sender: "user", text: messageText }]);
    setChatLoading(true);
    setError("");

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          currentCvData: cvData,
          userMessage: messageText,
          position,
          language,
          pages,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "CV güncellenirken bir hata oluştu.");
      }

      setCvData(data.updatedCvData);
      setChatHistory((prev) => [
        ...prev,
        {
          sender: "ai",
          text: "CV'nizi belirttiğiniz doğrultuda güncelledim. Yeni önizlemeyi kontrol edebilirsiniz. Başka bir değişiklik yapmak ister misiniz?",
        },
      ]);
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : "Güncelleme sırasında hata oluştu.";
      setError(errorMessage);
      setChatHistory((prev) => [
        ...prev,
        {
          sender: "ai",
          text: `Özür dilerim, güncelleme yapılırken bir hata oluştu: ${errorMessage}. Lütfen isteğinizi tekrar yazmayı deneyin.`,
        },
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="app-container">
      {/* Sidebar - Control Panel */}
      <aside className="sidebar">
        <div className="sidebar-header">
          <div className="logo-icon">CV</div>
          <div className="logo-text">
            <h1>CV Optimizer AI</h1>
            <p>ATS Uyumlu & Gemini Destekli</p>
          </div>
        </div>

        {/* Tab Selection (only visible after CV is loaded) */}
        {cvData && (
          <div
            style={{
              display: "flex",
              borderBottom: "1px solid var(--border-color)",
              background: "rgba(255,255,255,0.02)",
            }}
          >
            <button
              onClick={() => setActiveTab("setup")}
              className={`style-btn ${activeTab === "setup" ? "active" : ""}`}
              style={{ flex: 1, padding: "1rem", borderRadius: 0, fontSize: "0.9rem" }}
            >
              Yapılandırma
            </button>
            <button
              onClick={() => setActiveTab("chat")}
              className={`style-btn ${activeTab === "chat" ? "active" : ""}`}
              style={{ flex: 1, padding: "1rem", borderRadius: 0, fontSize: "0.9rem" }}
            >
              Dinamik Revizyon (AI)
            </button>
          </div>
        )}

        <div className="sidebar-content">
          {/* Tab 1: Setup Form */}
          {(activeTab === "setup" || !cvData) && (
            <form onSubmit={handleOptimize} style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
              {/* PDF Upload zone */}
              <div className="form-group">
                <span className="form-label">Özgeçmiş PDF Yükle</span>
                {!file ? (
                  <div
                    className={`upload-zone ${dragActive ? "drag-active" : ""}`}
                    onDragEnter={handleDrag}
                    onDragOver={handleDrag}
                    onDragLeave={handleDrag}
                    onDrop={handleDrop}
                    onClick={handleUploadZoneClick}
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf"
                      onChange={handleFileChange}
                      style={{ display: "none" }}
                    />
                    <div className="upload-icon">📄</div>
                    <p style={{ fontSize: "0.9rem", fontWeight: 500 }}>
                      Sürükleyip bırakın veya dosyayı seçin
                    </p>
                    <p style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                      Yalnızca PDF formatı desteklenir
                    </p>
                  </div>
                ) : (
                  <div className="file-info">
                    <span style={{ fontSize: "0.9rem", textOverflow: "ellipsis", overflow: "hidden", whiteSpace: "nowrap" }}>
                      📁 {file.name}
                    </span>
                    <button type="button" onClick={() => setFile(null)} className="remove-file-btn">
                      ✕
                    </button>
                  </div>
                )}
              </div>

              {/* Target Job Field */}
              <div className="form-group">
                <label className="form-label" htmlFor="position">
                  Hedef Pozisyon / Alan
                </label>
                <input
                  id="position"
                  type="text"
                  className="form-input"
                  placeholder="Örn: Senior Frontend Developer, Data Analyst"
                  value={position}
                  onChange={(e) => setPosition(e.target.value)}
                  required
                />
              </div>

              {/* Language Preference */}
              <div className="form-group">
                <label className="form-label" htmlFor="language">
                  CV Dili
                </label>
                <select
                  id="language"
                  className="form-select"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                >
                  <option value="Turkish">Türkçe</option>
                  <option value="English">İngilizce (English)</option>
                  <option value="German">Almanca (Deutsch)</option>
                  <option value="French">Fransızca (Français)</option>
                </select>
              </div>

              {/* Page Count Preferences */}
              <div className="form-group">
                <label className="form-label" htmlFor="pages">
                  Sayfa Sayısı Limiti
                </label>
                <select
                  id="pages"
                  className="form-select"
                  value={pages}
                  onChange={(e) => setPages(e.target.value)}
                >
                  <option value="Free">Serbest (İçeriğe göre)</option>
                  <option value="1 Page">1 Sayfa (Kompakt)</option>
                  <option value="2 Pages">2 Sayfa</option>
                </select>
              </div>

              {/* Extra instructions */}
              <div className="form-group">
                <label className="form-label" htmlFor="notes">
                  Eklemek / Vurgulamak İstedikleriniz
                </label>
                <textarea
                  id="notes"
                  className="form-textarea"
                  placeholder="Örn: Projelerimdeki React deneyimini öne çıkar. İş tecrübelerimi daha teknik bir dille anlat."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>

              {error && (
                <div style={{ color: "#ef4444", fontSize: "0.85rem", background: "rgba(239, 68, 68, 0.1)", padding: "0.75rem", borderRadius: "8px", border: "1px solid rgba(239, 68, 68, 0.2)" }}>
                  ⚠️ {error}
                </div>
              )}

              <button
                type="submit"
                className="btn btn-primary"
                disabled={loading || !file || !position.trim()}
              >
                {loading ? (
                  <>
                    <div className="spinner" />
                    CV Analiz Ediliyor...
                  </>
                ) : cvData ? (
                  "Yeniden Optimize Et"
                ) : (
                  "CV Optimize Et"
                )}
              </button>
            </form>
          )}

          {/* Tab 2: Chat / Revision Panel */}
          {activeTab === "chat" && cvData && (
            <div className="chat-container">
              <div className="chat-history">
                {chatHistory.map((msg, index) => (
                  <div key={index} className={`chat-message ${msg.sender}`}>
                    <div style={{ whiteSpace: "pre-wrap" }}>{msg.text}</div>
                  </div>
                ))}
                {chatLoading && (
                  <div className="chat-message ai" style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
                    <div className="spinner" style={{ width: "16px", height: "16px", borderWidth: "2px" }} />
                    CV güncelleniyor...
                  </div>
                )}
              </div>

              <form onSubmit={handleSendMessage} className="chat-input-area">
                <input
                  type="text"
                  className="chat-input"
                  placeholder="Değişiklik isteğinizi buraya yazın..."
                  value={userMessage}
                  onChange={(e) => setUserMessage(e.target.value)}
                  disabled={chatLoading}
                />
                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ padding: "0.75rem 1.25rem" }}
                  disabled={chatLoading || !userMessage.trim()}
                >
                  Gönder
                </button>
              </form>
            </div>
          )}
        </div>
      </aside>

      {/* Workspace - Live CV A4 Preview */}
      <main className="workspace">
        {loading ? (
          <div className="full-loader">
            <div className="spinner" style={{ width: "48px", height: "48px", borderWidth: "4px" }} />
            <h2 style={{ fontSize: "1.25rem", fontWeight: 600 }}>Özgeçmişiniz Optimize Ediliyor</h2>
            <p style={{ color: "var(--text-muted)", fontSize: "0.9rem" }}>
              Yüklediğiniz CV analiz ediliyor ve ATS uyumlu olarak yeniden yazılıyor. Bu işlem 10-15 saniye sürebilir...
            </p>
          </div>
        ) : cvData ? (
          <>
            {/* Custom Toolbar */}
            <div className="workspace-header">
              {/* Template / Style Choice */}
              <div className="cv-style-selectors">
                <button
                  onClick={() => setCvStyle("sans")}
                  className={`style-btn ${cvStyle === "sans" ? "active" : ""}`}
                >
                  Modern Sans
                </button>
                <button
                  onClick={() => setCvStyle("serif")}
                  className={`style-btn ${cvStyle === "serif" ? "active" : ""}`}
                >
                  Klasik Serif
                </button>
                <button
                  onClick={() => setCvStyle("compact")}
                  className={`style-btn ${cvStyle === "compact" ? "active" : ""}`}
                >
                  Kompakt
                </button>
              </div>

              {/* Accent Color Chooser */}
              <div style={{ display: "flex", gap: "1rem", alignItems: "center" }}>
                <div className="cv-colors">
                  {colors.map((color) => (
                    <div
                      key={color.value}
                      className={`color-dot ${cvColor === color.value ? "active" : ""}`}
                      style={{ backgroundColor: color.value }}
                      onClick={() => setCvColor(color.value)}
                      title={color.name}
                    />
                  ))}
                </div>

                <button onClick={handlePrint} className="btn btn-primary" style={{ padding: "0.5rem 1rem", fontSize: "0.85rem" }}>
                  🖨️ PDF Olarak İndir / Yazdır
                </button>
              </div>
            </div>

            {/* A4 Sheet Preview */}
            <div
              className={`cv-sheet ${cvStyle}`}
              style={{
                "--cv-accent": cvColor,
              } as React.CSSProperties}
            >
              {/* Header section */}
              <header className="cv-header">
                <h2 className="cv-name">{cvData.contactInfo.fullName}</h2>
                <div className="cv-title">{cvData.contactInfo.title}</div>
                <div className="cv-contact">
                  {cvData.contactInfo.email && (
                    <span>📧 {cvData.contactInfo.email}</span>
                  )}
                  {cvData.contactInfo.phone && (
                    <span>📞 {cvData.contactInfo.phone}</span>
                  )}
                  {cvData.contactInfo.location && (
                    <span>📍 {cvData.contactInfo.location}</span>
                  )}
                  {cvData.contactInfo.linkedin && (
                    <span>
                      🔗{" "}
                      <a
                        href={cvData.contactInfo.linkedin.startsWith("http") ? cvData.contactInfo.linkedin : `https://${cvData.contactInfo.linkedin}`}
                        target="_blank"
                        rel="noreferrer"
                        style={{ color: "inherit", textDecoration: "none" }}
                      >
                        LinkedIn
                      </a>
                    </span>
                  )}
                  {cvData.contactInfo.github && (
                    <span>
                      💻{" "}
                      <a
                        href={cvData.contactInfo.github.startsWith("http") ? cvData.contactInfo.github : `https://${cvData.contactInfo.github}`}
                        target="_blank"
                        rel="noreferrer"
                        style={{ color: "inherit", textDecoration: "none" }}
                      >
                        GitHub
                      </a>
                    </span>
                  )}
                  {cvData.contactInfo.website && (
                    <span>
                      🌐{" "}
                      <a
                        href={cvData.contactInfo.website.startsWith("http") ? cvData.contactInfo.website : `https://${cvData.contactInfo.website}`}
                        target="_blank"
                        rel="noreferrer"
                        style={{ color: "inherit", textDecoration: "none" }}
                      >
                        Portfolyo
                      </a>
                    </span>
                  )}
                </div>
              </header>

              {/* Summary Profile */}
              {cvData.summary && (
                <section className="cv-section">
                  <h3 className="cv-section-title">Profesyonel Özet</h3>
                  <p className="cv-summary">{cvData.summary}</p>
                </section>
              )}

              {/* Experience */}
              {cvData.experience && cvData.experience.length > 0 && (
                <section className="cv-section">
                  <h3 className="cv-section-title">İş Deneyimi</h3>
                  {cvData.experience.map((job, idx) => (
                    <div key={idx} className="cv-job">
                      <div className="cv-job-header">
                        <span>{job.position}</span>
                        <span>{job.company}</span>
                      </div>
                      <div className="cv-job-subheader">
                        <span>{job.startDate} - {job.endDate}</span>
                        <span>{job.location}</span>
                      </div>
                      {job.highlights && job.highlights.length > 0 && (
                        <ul className="cv-job-bullets">
                          {job.highlights.map((bullet, bulletIdx) => (
                            <li key={bulletIdx}>{bullet}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </section>
              )}

              {/* Education */}
              {cvData.education && cvData.education.length > 0 && (
                <section className="cv-section">
                  <h3 className="cv-section-title">Eğitim</h3>
                  {cvData.education.map((edu, idx) => (
                    <div key={idx} className="cv-edu">
                      <div className="cv-edu-header">
                        <span>{edu.school}</span>
                        <span>{edu.degree} - {edu.fieldOfStudy}</span>
                      </div>
                      <div className="cv-edu-subheader">
                        <span>{edu.startDate} - {edu.endDate}</span>
                        <span>{edu.location}</span>
                      </div>
                    </div>
                  ))}
                </section>
              )}

              {/* Skills */}
              {cvData.skills && cvData.skills.length > 0 && (
                <section className="cv-section">
                  <h3 className="cv-section-title">Yetenekler</h3>
                  <div className="cv-skills-grid">
                    {cvData.skills.map((skillGroup, idx) => (
                      <div key={idx} className="cv-skill-row">
                        <span className="cv-skill-cat">{skillGroup.category}</span>
                        <span className="cv-skill-items">
                          {skillGroup.items.join(", ")}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Projects */}
              {cvData.projects && cvData.projects.length > 0 && (
                <section className="cv-section">
                  <h3 className="cv-section-title">Projeler</h3>
                  {cvData.projects.map((proj, idx) => (
                    <div key={idx} className="cv-project">
                      <div className="cv-project-header">
                        <span>
                          {proj.name}
                          {proj.url && (
                            <span style={{ fontSize: "0.8rem", fontWeight: "normal", marginLeft: "0.5rem" }}>
                              (
                              <a href={proj.url.startsWith("http") ? proj.url : `https://${proj.url}`} target="_blank" rel="noreferrer" style={{ color: "var(--cv-accent)", textDecoration: "none" }}>
                                Link
                              </a>
                              )
                            </span>
                          )}
                        </span>
                      </div>
                      <p className="cv-project-desc">{proj.description}</p>
                      {proj.technologies && proj.technologies.length > 0 && (
                        <p className="cv-project-tech">
                          Teknolojiler: {proj.technologies.join(", ")}
                        </p>
                      )}
                    </div>
                  ))}
                </section>
              )}

              {/* Languages & Certifications Side-by-Side or Combined */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
                {cvData.languages && cvData.languages.length > 0 && (
                  <section className="cv-section" style={{ marginBottom: 0 }}>
                    <h3 className="cv-section-title">Diller</h3>
                    <div className="cv-inline-list" style={{ flexDirection: "column", gap: "0.25rem" }}>
                      {cvData.languages.map((lang, idx) => (
                        <div key={idx} className="cv-inline-item">
                          <span className="cv-inline-item-label">{lang.language}:</span>
                          <span className="cv-inline-item-val">{lang.level}</span>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {cvData.certifications && cvData.certifications.length > 0 && (
                  <section className="cv-section" style={{ marginBottom: 0 }}>
                    <h3 className="cv-section-title">Sertifikalar</h3>
                    <ul style={{ paddingLeft: "1.25rem", fontSize: "0.85rem" }}>
                      {cvData.certifications.map((cert, idx) => (
                        <li key={idx} style={{ color: "var(--cv-text)" }}>
                          {cert}
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </div>
            </div>
          </>
        ) : (
          <div className="empty-workspace">
            <div className="empty-workspace-icon">📄</div>
            <h2 style={{ color: "white", fontSize: "1.25rem", fontWeight: 600 }}>Önizleme Alanı</h2>
            <p style={{ fontSize: "0.9rem" }}>
              Özgeçmişinizi sol taraftaki formdan yükleyip optimize ettikten sonra, ATS uyumlu çıktı burada görüntülenecektir.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
