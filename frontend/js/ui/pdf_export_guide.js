/**
 * Aethermoor - PDF Export for Game Guide
 *
 * Generates a comprehensive, multi-page PDF document of the game guide
 * using the jsPDF library. Supports section filtering, table of contents
 * generation, and styled cover pages.
 *
 * jsPDF is loaded dynamically from CDN if not already present on the page.
 *
 * @module PDFExportGuide
 */

class PDFExportGuide {
  /**
   * Creates a new PDFExportGuide instance.
   * jsPDF reference is populated during init().
   */
  constructor() {
    /** @type {Function|null} jsPDF constructor function */
    this.jsPDF = null;
    /** @type {boolean} Whether jsPDF has been loaded */
    this._loaded = false;
    /** @type {boolean} Whether a dialog is currently open */
    this._dialogOpen = false;
  }

  /**
   * Loads jsPDF from CDN if it is not already available on the page.
   *
   * @returns {Promise<void>}
   */
  async init() {
    if (window.jspdf && window.jspdf.jsPDF) {
      this.jsPDF = window.jspdf.jsPDF;
      this._loaded = true;
      return;
    }

    try {
      await this._loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');

      if (window.jspdf && window.jspdf.jsPDF) {
        this.jsPDF = window.jspdf.jsPDF;
        this._loaded = true;
      } else {
        console.error('[PDFExportGuide] jsPDF loaded but constructor not found on window.jspdf');
      }
    } catch (err) {
      console.error('[PDFExportGuide] Failed to load jsPDF from CDN:', err);
    }
  }

  /**
   * Dynamically loads an external script via a <script> tag.
   *
   * @param {string} src - URL of the script to load.
   * @returns {Promise<void>} Resolves when the script has loaded.
   * @private
   */
  _loadScript(src) {
    return new Promise((resolve, reject) => {
      if (document.querySelector(`script[src="${src}"]`)) {
        resolve();
        return;
      }

      const script = document.createElement('script');
      script.src = src;
      script.async = true;
      script.onload = resolve;
      script.onerror = () => reject(new Error(`Failed to load script: ${src}`));
      document.head.appendChild(script);
    });
  }

  /**
   * Generates a PDF document from the provided guide data and saves it.
   *
   * @param {Object} guideData - Guide data object.
   * @param {Array<Object>} guideData.sections - Array of section objects.
   *   Each section: { id, title, isHeader, content: string[] }
   * @param {Object} [options] - Export options.
   * @param {Array<string>|null} [options.includeSections=null] - Array of section IDs to include.
   *   null means include all sections.
   * @param {string} [options.orientation='portrait'] - PDF orientation.
   * @returns {Promise<boolean>} true on success, false on failure.
   */
  async generate(guideData, options = {}) {
    // Ensure jsPDF is loaded
    if (!this.jsPDF) {
      await this.init();
      if (!this.jsPDF) {
        console.error('[PDFExportGuide] jsPDF is not available. Cannot generate PDF.');
        return false;
      }
    }

    // Validate input
    if (!guideData || !guideData.sections || !Array.isArray(guideData.sections)) {
      console.warn('[PDFExportGuide] No guide data provided for export.');
      return false;
    }

    const {
      includeSections = null,
      orientation = 'portrait'
    } = options;

    try {
      const doc = new this.jsPDF(orientation);
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();

      // -- Cover page --
      doc.setFillColor(26, 10, 46);
      doc.rect(0, 0, pageWidth, pageHeight, 'F');

      doc.setTextColor(255, 215, 0);
      doc.setFontSize(36);
      doc.text('AETHERMOOR', pageWidth / 2, pageHeight / 2 - 30, { align: 'center' });

      doc.setFontSize(20);
      doc.setTextColor(200, 200, 200);
      doc.text('Complete Game Guide', pageWidth / 2, pageHeight / 2 + 10, { align: 'center' });

      doc.setFontSize(12);
      const version = typeof window.GAME_VERSION !== 'undefined' ? window.GAME_VERSION : '0.1.0';
      doc.text(`Version ${version}`, pageWidth / 2, pageHeight / 2 + 30, { align: 'center' });
      doc.text(`Generated: ${new Date().toLocaleDateString()}`, pageWidth / 2, pageHeight / 2 + 45, { align: 'center' });

      // -- Filter sections --
      let sections = guideData.sections || [];
      if (includeSections && Array.isArray(includeSections)) {
        sections = sections.filter(s => includeSections.includes(s.id));
      }

      // Guard against empty section set
      if (sections.length === 0) {
        console.warn('[PDFExportGuide] No sections match the filter criteria.');
        return false;
      }

      // -- Table of contents --
      doc.addPage();
      doc.setTextColor(0, 0, 0);
      doc.setFontSize(20);
      doc.text('Table of Contents', pageWidth / 2, 20, { align: 'center' });

      let tocY = 35;
      sections.forEach((section, index) => {
        if (tocY > pageHeight - 20) {
          doc.addPage();
          tocY = 20;
        }
        doc.setFontSize(section.isHeader ? 14 : 11);
        doc.setFont(undefined, section.isHeader ? 'bold' : 'normal');
        const indent = section.isHeader ? 0 : 10;
        doc.text(section.title, 20 + indent, tocY);
        tocY += section.isHeader ? 10 : 7;
      });

      // -- Content pages --
      sections.forEach(section => {
        doc.addPage();
        doc.setFontSize(section.isHeader ? 18 : 14);
        doc.setFont(undefined, section.isHeader ? 'bold' : 'normal');
        doc.setTextColor(74, 14, 78);
        doc.text(section.title, 20, 20);
        doc.setTextColor(0, 0, 0);

        let contentY = 30;
        const paragraphs = section.content || [];

        paragraphs.forEach(paragraph => {
          if (contentY > pageHeight - 30) {
            doc.addPage();
            contentY = 20;
          }

          const lines = doc.splitTextToSize(paragraph, pageWidth - 40);
          doc.setFontSize(10);
          doc.text(lines, 20, contentY);
          contentY += lines.length * 5 + 5;
        });
      });

      // -- Save the PDF --
      const safeVersion = String(version).replace(/[^a-zA-Z0-9._-]/g, '_');
      doc.save(`aethermoor-game-guide-v${safeVersion}.pdf`);
      return true;
    } catch (err) {
      console.error('[PDFExportGuide] Error generating PDF:', err);
      return false;
    }
  }

  /**
   * Shows a dialog with section checkboxes for selecting which guide
   * sections to include in the exported PDF.
   *
   * @param {Array<Object>} sections - Array of section objects to choose from.
   *   Each section: { id, title, isHeader }
   * @returns {Promise<Array<string>|null>} Array of selected section IDs, or null if cancelled.
   */
  showOptionsDialog(sections) {
    return new Promise((resolve) => {
      if (this._dialogOpen) return;
      this._dialogOpen = true;

      if (!sections || !Array.isArray(sections) || sections.length === 0) {
        console.warn('[PDFExportGuide] No sections provided for dialog.');
        this._dialogOpen = false;
        resolve(null);
        return;
      }

      const overlay = document.createElement('div');
      overlay.className = 'pdf-guide-dialog-overlay';
      overlay.style.cssText =
        'position: fixed; top: 0; left: 0; width: 100%; height: 100%; ' +
        'background: rgba(0, 0, 0, 0.6); z-index: 9999; ' +
        'display: flex; align-items: center; justify-content: center;';

      const dialog = document.createElement('div');
      dialog.className = 'pdf-guide-dialog';
      dialog.style.cssText =
        'background: #1a0a2e; color: #e0d0e8; border: 1px solid #4a0e4e; ' +
        'border-radius: 8px; padding: 24px; width: 450px; max-width: 90vw; ' +
        'max-height: 80vh; display: flex; flex-direction: column; ' +
        'font-family: inherit;';

      // Build section checkboxes HTML
      let sectionsHTML = '';
      sections.forEach(section => {
        const indent = section.isHeader ? '' : 'style="margin-left: 20px;"';
        const weight = section.isHeader ? 'font-weight: bold;' : '';
        sectionsHTML += `
          <label ${indent} style="display: flex; align-items: center; gap: 8px; cursor: pointer; padding: 4px 0; ${weight}">
            <input type="checkbox" class="pdf-guide-section-cb" value="${section.id}" checked />
            <span>${section.title}</span>
          </label>
        `;
      });

      dialog.innerHTML = `
        <h2 style="margin: 0 0 16px 0; color: #ffd700; font-size: 18px;">Export Game Guide</h2>

        <div style="margin-bottom: 8px; display: flex; gap: 8px;">
          <button id="pdf-guide-select-all" style="
            padding: 4px 12px; background: #2a1a3e; color: #e0d0e8;
            border: 1px solid #4a0e4e; border-radius: 4px; cursor: pointer;
            font-size: 12px;
          ">Select All</button>
          <button id="pdf-guide-deselect-all" style="
            padding: 4px 12px; background: #2a1a3e; color: #e0d0e8;
            border: 1px solid #4a0e4e; border-radius: 4px; cursor: pointer;
            font-size: 12px;
          ">Deselect All</button>
        </div>

        <div style="
          flex: 1; overflow-y: auto; margin-bottom: 16px; padding: 8px;
          background: #0e0620; border-radius: 4px; border: 1px solid #2a1a3e;
        ">
          ${sectionsHTML}
        </div>

        <div style="display: flex; gap: 8px; justify-content: flex-end;">
          <button id="pdf-guide-cancel-btn" style="
            padding: 8px 16px; background: #3a2a4e; color: #e0d0e8;
            border: 1px solid #4a0e4e; border-radius: 4px; cursor: pointer;
          ">Cancel</button>
          <button id="pdf-guide-generate-btn" style="
            padding: 8px 16px; background: #4a0e4e; color: #ffd700;
            border: 1px solid #6a2e6e; border-radius: 4px; cursor: pointer;
            font-weight: bold;
          ">Generate PDF</button>
        </div>
      `;

      overlay.appendChild(dialog);
      document.body.appendChild(overlay);

      // Wire up buttons
      const closeDialog = () => {
        overlay.remove();
        this._dialogOpen = false;
      };

      // Select All
      overlay.querySelector('#pdf-guide-select-all').addEventListener('click', () => {
        overlay.querySelectorAll('.pdf-guide-section-cb').forEach(cb => {
          cb.checked = true;
        });
      });

      // Deselect All
      overlay.querySelector('#pdf-guide-deselect-all').addEventListener('click', () => {
        overlay.querySelectorAll('.pdf-guide-section-cb').forEach(cb => {
          cb.checked = false;
        });
      });

      // Cancel
      overlay.querySelector('#pdf-guide-cancel-btn').addEventListener('click', () => {
        closeDialog();
        resolve(null);
      });

      // Generate
      overlay.querySelector('#pdf-guide-generate-btn').addEventListener('click', () => {
        const selectedIds = [];
        overlay.querySelectorAll('.pdf-guide-section-cb:checked').forEach(cb => {
          selectedIds.push(cb.value);
        });

        closeDialog();

        if (selectedIds.length === 0) {
          console.warn('[PDFExportGuide] No sections selected.');
          resolve(null);
          return;
        }

        resolve(selectedIds);
      });

      // Close on overlay click
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) {
          closeDialog();
          resolve(null);
        }
      });

      // Close on Escape
      const escHandler = (e) => {
        if (e.key === 'Escape') {
          closeDialog();
          resolve(null);
          document.removeEventListener('keydown', escHandler);
        }
      };
      document.addEventListener('keydown', escHandler);
    });
  }
}
