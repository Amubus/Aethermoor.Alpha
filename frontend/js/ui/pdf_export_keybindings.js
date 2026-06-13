/**
 * Aethermoor - PDF Export for Key Bindings
 *
 * Generates printable PDF documents of the player's key binding configuration
 * using the jsPDF library (with autoTable plugin). Supports export options
 * such as all/modified bindings, conflict reporting, and character info.
 *
 * jsPDF is loaded dynamically from CDN if not already present on the page.
 *
 * @module PDFExportKeybindings
 */

class PDFExportKeybindings {
  /**
   * Creates a new PDFExportKeybindings instance.
   * jsPDF and autoTable references are populated during init().
   */
  constructor() {
    /** @type {Function|null} jsPDF constructor function */
    this.jsPDF = null;
    /** @type {Function|null} autoTable plugin reference */
    this.autoTable = null;
    /** @type {boolean} Whether jsPDF has been loaded */
    this._loaded = false;
    /** @type {boolean} Whether a dialog is currently open */
    this._dialogOpen = false;
  }

  /**
   * Loads jsPDF from CDN if it is not already available on the page.
   * Also checks for the autoTable plugin.
   *
   * @returns {Promise<void>}
   */
  async init() {
    // If jsPDF is already loaded, grab references and return
    if (window.jspdf && window.jspdf.jsPDF) {
      this.jsPDF = window.jspdf.jsPDF;
      this.autoTable = window.jspdf.jsPDF.API?.autoTable || null;
      this._loaded = true;
      return;
    }

    // Attempt to load jsPDF from CDN
    try {
      await this._loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
      await this._loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js');

      if (window.jspdf && window.jspdf.jsPDF) {
        this.jsPDF = window.jspdf.jsPDF;
        this.autoTable = window.jspdf.jsPDF.API?.autoTable || null;
        this._loaded = true;
      } else {
        console.error('[PDFExportKeybindings] jsPDF loaded but constructor not found on window.jspdf');
      }
    } catch (err) {
      console.error('[PDFExportKeybindings] Failed to load jsPDF from CDN:', err);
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
      // Check if script is already in the document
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
   * Generates a PDF document from the provided key bindings and saves it.
   *
   * @param {Array<Object>} keybindings - Array of key binding objects.
   * @param {Object} [user] - Current user object (optional).
   * @param {Object} [character] - Current character object (optional).
   * @param {Object} [options] - Export options.
   * @param {boolean} [options.includeAll=true] - Include all bindings (vs only modified).
   * @param {boolean} [options.onlyModified=false] - Only include modified bindings.
   * @param {boolean} [options.includeConflicts=true] - Include a conflicts section.
   * @param {boolean} [options.includeCharacterInfo=true] - Include player/character info.
   * @param {string} [options.orientation='portrait'] - PDF orientation.
   * @returns {Promise<string|undefined>} The generated filename, or undefined on failure.
   */
  async generate(keybindings, user, character, options = {}) {
    // Ensure jsPDF is loaded
    if (!this.jsPDF) {
      await this.init();
      if (!this.jsPDF) {
        console.error('[PDFExportKeybindings] jsPDF is not available. Cannot generate PDF.');
        return;
      }
    }

    // Validate input
    if (!keybindings || !Array.isArray(keybindings) || keybindings.length === 0) {
      console.warn('[PDFExportKeybindings] No key bindings provided for export.');
      return;
    }

    const {
      includeAll = true,
      onlyModified = false,
      includeConflicts = true,
      includeCharacterInfo = true,
      orientation = 'portrait'
    } = options;

    try {
      const doc = new this.jsPDF(orientation);
      const pageWidth = doc.internal.pageSize.getWidth();

      // -- Title Page --
      doc.setFontSize(22);
      doc.text('AETHERMOOR', pageWidth / 2, 20, { align: 'center' });

      doc.setFontSize(14);
      doc.text('Key Bindings Reference', pageWidth / 2, 30, { align: 'center' });

      doc.setFontSize(10);
      const version = typeof window.GAME_VERSION !== 'undefined' ? window.GAME_VERSION : '0.1.0';
      doc.text(`Version ${version} | ${new Date().toLocaleDateString()}`, pageWidth / 2, 38, { align: 'center' });

      const keyboardLayout = (window.SettingsUI && window.SettingsUI.keyboardLayout) || 'QWERTY';
      doc.text(`Keyboard Layout: ${keyboardLayout}`, pageWidth / 2, 44, { align: 'center' });

      if (includeCharacterInfo && character) {
        const username = (user && user.username) || 'Unknown';
        const charName = character.name || 'Unknown';
        const primaryClass = character.classPrimary || '';
        const secondaryClass = character.classSecondary || '';
        const classStr = secondaryClass ? `${primaryClass}/${secondaryClass}` : primaryClass;

        doc.text(`Player: ${username}`, pageWidth / 2, 52, { align: 'center' });
        doc.text(`Character: ${charName} (${classStr})`, pageWidth / 2, 58, { align: 'center' });
      }

      // -- Determine which bindings to export --
      let bindingsToExport;
      if (onlyModified) {
        bindingsToExport = keybindings.filter(b => b.modified);
      } else if (includeAll) {
        bindingsToExport = [...keybindings];
      } else {
        bindingsToExport = [...keybindings];
      }

      // Guard against empty set after filtering
      if (bindingsToExport.length === 0) {
        console.warn('[PDFExportKeybindings] No bindings match the export criteria.');
        return;
      }

      // -- Group by category --
      const categories = {};
      const categoryOrder = [];

      bindingsToExport.forEach(b => {
        const cat = b.category || 'Uncategorized';
        if (!categories[cat]) {
          categories[cat] = [];
          categoryOrder.push(cat);
        }
        categories[cat].push(b);
      });

      let yPos = includeCharacterInfo && character ? 65 : 50;

      // -- Render each category as a table --
      for (const category of categoryOrder) {
        const bindings = categories[category];

        // Page break if we are near the bottom
        if (yPos > 250) {
          doc.addPage();
          yPos = 20;
        }

        doc.setFontSize(14);
        doc.setFont(undefined, 'bold');
        doc.text(category.toUpperCase(), 14, yPos);
        yPos += 8;

        const tableData = bindings.map(b => [
          b.action || '',
          b.currentKey || '',
          b.description || ''
        ]);

        doc.autoTable({
          startY: yPos,
          head: [['Action', 'Key', 'Description']],
          body: tableData,
          theme: 'striped',
          headStyles: { fillColor: [74, 14, 78] },
          styles: { fontSize: 9 },
          margin: { left: 14, right: 14 }
        });

        yPos = doc.lastAutoTable.finalY + 12;
      }

      // -- Conflicts section --
      if (includeConflicts) {
        const conflicts = this._detectConflicts(bindingsToExport);

        if (conflicts.length > 0) {
          if (yPos > 230) {
            doc.addPage();
            yPos = 20;
          }

          doc.setFontSize(14);
          doc.setFont(undefined, 'bold');
          doc.setTextColor(255, 0, 0);
          doc.text('KEY CONFLICTS DETECTED', 14, yPos);
          doc.setTextColor(0, 0, 0);
          yPos += 8;

          const conflictData = conflicts.map(c => [
            c.key,
            c.bindings.map(b => b.action).join(', ')
          ]);

          doc.autoTable({
            startY: yPos,
            head: [['Key', 'Conflicting Actions']],
            body: conflictData,
            theme: 'striped',
            headStyles: { fillColor: [200, 50, 50] },
            styles: { fontSize: 9 },
            margin: { left: 14, right: 14 }
          });
        }
      }

      // -- Footer on all pages --
      const pageCount = doc.internal.getNumberOfPages();
      const pageHeight = doc.internal.pageSize.getHeight();

      for (let i = 1; i <= pageCount; i++) {
        doc.setPage(i);
        doc.setFontSize(8);
        doc.setTextColor(128, 128, 128);
        doc.text(
          `Aethermoor Key Bindings | Page ${i} of ${pageCount}`,
          pageWidth / 2,
          pageHeight - 10,
          { align: 'center' }
        );
      }

      // -- Save the PDF --
      const charName = (character && character.name) || 'export';
      const safeName = charName.replace(/[^a-zA-Z0-9_-]/g, '_');
      const filename = `aethermoor-keybindings-${safeName}-${Date.now()}.pdf`;

      doc.save(filename);
      return filename;
    } catch (err) {
      console.error('[PDFExportKeybindings] Error generating PDF:', err);
    }
  }

  /**
   * Detects key conflicts within a list of bindings.
   * A conflict is when the same key is assigned to multiple actions.
   *
   * @param {Array<Object>} bindings - Bindings to check.
   * @returns {Array<{key: string, bindings: Array<Object>}>}
   * @private
   */
  _detectConflicts(bindings) {
    const keyMap = {};

    bindings.forEach(b => {
      if (!b || !b.currentKey) return;
      const key = b.currentKey.toLowerCase();
      if (!keyMap[key]) keyMap[key] = [];
      keyMap[key].push(b);
    });

    return Object.entries(keyMap)
      .filter(([key, bindings]) => bindings.length > 1)
      .map(([key, bindings]) => ({ key, bindings }));
  }

  /**
   * Shows a dialog with export options before generating the PDF.
   * The user can choose which bindings to include, whether to show
   * conflicts, character info, and the page orientation.
   *
   * @returns {Promise<Object|null>} Resolves with the selected options, or null if cancelled.
   */
  showOptionsDialog() {
    return new Promise((resolve) => {
      // Prevent multiple dialogs
      if (this._dialogOpen) return;
      this._dialogOpen = true;

      const overlay = document.createElement('div');
      overlay.className = 'pdf-export-dialog-overlay';
      overlay.style.cssText =
        'position: fixed; top: 0; left: 0; width: 100%; height: 100%; ' +
        'background: rgba(0, 0, 0, 0.6); z-index: 9999; ' +
        'display: flex; align-items: center; justify-content: center;';

      const dialog = document.createElement('div');
      dialog.className = 'pdf-export-dialog';
      dialog.style.cssText =
        'background: #1a0a2e; color: #e0d0e8; border: 1px solid #4a0e4e; ' +
        'border-radius: 8px; padding: 24px; width: 400px; max-width: 90vw; ' +
        'font-family: inherit;';

      dialog.innerHTML = `
        <h2 style="margin: 0 0 16px 0; color: #ffd700; font-size: 18px;">Export Key Bindings</h2>

        <div style="margin-bottom: 12px;">
          <label style="display: flex; align-items: center; gap: 8px; cursor: pointer;">
            <input type="checkbox" id="pdf-opt-all" checked />
            <span>Include all bindings</span>
          </label>
        </div>

        <div style="margin-bottom: 12px;">
          <label style="display: flex; align-items: center; gap: 8px; cursor: pointer;">
            <input type="checkbox" id="pdf-opt-modified" />
            <span>Only modified bindings</span>
          </label>
        </div>

        <div style="margin-bottom: 12px;">
          <label style="display: flex; align-items: center; gap: 8px; cursor: pointer;">
            <input type="checkbox" id="pdf-opt-conflicts" checked />
            <span>Include conflict warnings</span>
          </label>
        </div>

        <div style="margin-bottom: 12px;">
          <label style="display: flex; align-items: center; gap: 8px; cursor: pointer;">
            <input type="checkbox" id="pdf-opt-charinfo" checked />
            <span>Include character info</span>
          </label>
        </div>

        <div style="margin-bottom: 20px;">
          <label style="display: block; margin-bottom: 4px;">Orientation</label>
          <select id="pdf-opt-orientation" style="width: 100%; padding: 6px; background: #2a1a3e; color: #e0d0e8; border: 1px solid #4a0e4e; border-radius: 4px;">
            <option value="portrait">Portrait</option>
            <option value="landscape">Landscape</option>
          </select>
        </div>

        <div style="display: flex; gap: 8px; justify-content: flex-end;">
          <button id="pdf-cancel-btn" style="
            padding: 8px 16px; background: #3a2a4e; color: #e0d0e8;
            border: 1px solid #4a0e4e; border-radius: 4px; cursor: pointer;
          ">Cancel</button>
          <button id="pdf-generate-btn" style="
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

      overlay.querySelector('#pdf-cancel-btn').addEventListener('click', () => {
        closeDialog();
        resolve(null);
      });

      overlay.querySelector('#pdf-generate-btn').addEventListener('click', () => {
        const includeAll = overlay.querySelector('#pdf-opt-all').checked;
        const onlyModified = overlay.querySelector('#pdf-opt-modified').checked;
        const includeConflicts = overlay.querySelector('#pdf-opt-conflicts').checked;
        const includeCharacterInfo = overlay.querySelector('#pdf-opt-charinfo').checked;
        const orientation = overlay.querySelector('#pdf-opt-orientation').value;

        closeDialog();
        resolve({ includeAll, onlyModified, includeConflicts, includeCharacterInfo, orientation });
      });

      // Close on overlay click (outside dialog)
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
