/**
 * Aethermoor - Modal Dialog System (Phase 3)
 *
 * Comprehensive dialog manager supporting alerts, confirmations, prompts,
 * dynamic forms, multi-step wizards, and custom HTML dialogs. All dialogs
 * return Promises for clean async/await usage patterns.
 *
 * Dependencies: window.GameState, window.PanelManager
 */
class DialogManager {
  constructor() {
    this.activeDialogs = [];
    this.overlay = null;
    this.dialogIdCounter = 0;
    this.isTransitioning = false;
    this.escapeHandler = null;
    this.clickOutsideHandler = null;
  }

  /**
   * Initialize the overlay element that dims the background behind dialogs
   */
  init() {
    if (this.overlay) return;

    this.overlay = document.createElement('div');
    this.overlay.id = 'dialog-overlay';
    this.overlay.className = 'dialog-overlay';
    this.overlay.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background: rgba(0, 0, 0, 0.7);
      z-index: 10000;
      display: flex;
      align-items: center;
      justify-content: center;
      opacity: 0;
      transition: opacity 0.2s ease;
      backdrop-filter: blur(4px);
    `;

    // Click outside to close (only for closable dialogs)
    this.clickOutsideHandler = (e) => {
      if (e.target === this.overlay) {
        const topDialog = this.activeDialogs[this.activeDialogs.length - 1];
        if (topDialog && topDialog.closable) {
          this.closeLast();
        }
      }
    };
    this.overlay.addEventListener('click', this.clickOutsideHandler);

    // Escape key to close top dialog
    this.escapeHandler = (e) => {
      if (e.key === 'Escape' && this.activeDialogs.length > 0) {
        const topDialog = this.activeDialogs[this.activeDialogs.length - 1];
        if (topDialog.closable) {
          e.preventDefault();
          this.closeLast();
        }
      }
    };
    document.addEventListener('keydown', this.escapeHandler);

    document.body.appendChild(this.overlay);
    console.log('[DialogManager] Initialized');
  }

  /**
   * Show the overlay with fade-in animation
   */
  _showOverlay() {
    this.init();
    this.overlay.style.display = 'flex';
    requestAnimationFrame(() => {
      this.overlay.style.opacity = '1';
    });
  }

  /**
   * Hide the overlay if no dialogs remain
   */
  _hideOverlayIfEmpty() {
    if (this.activeDialogs.length === 0 && this.overlay) {
      this.overlay.style.opacity = '0';
      setTimeout(() => {
        if (this.activeDialogs.length === 0 && this.overlay) {
          this.overlay.style.display = 'none';
        }
      }, 200);
    }
  }

  /**
   * Create a standard dialog box element with header, body, and footer
   *
   * @param {string} title - Dialog title
   * @param {object} options - Dialog options { width, height, closable }
   * @returns {object} { dialogEl, headerEl, bodyEl, footerEl }
   */
  _createDialogBox(title, options = {}) {
    const id = `dialog-${++this.dialogIdCounter}`;
    const width = options.width || '420px';
    const height = options.height || 'auto';
    const closable = options.closable !== false;

    const dialogEl = document.createElement('div');
    dialogEl.id = id;
    dialogEl.className = 'dialog-box';
    dialogEl.style.cssText = `
      background: rgba(25, 22, 35, 0.98);
      border: 1px solid rgba(200, 168, 78, 0.3);
      border-radius: 6px;
      width: ${width};
      max-height: 80vh;
      overflow-y: auto;
      box-shadow: 0 8px 40px rgba(0, 0, 0, 0.6);
      color: #e0d0f0;
      font-size: 14px;
      opacity: 0;
      transform: scale(0.95) translateY(-10px);
      transition: opacity 0.2s ease, transform 0.2s ease;
    `;

    // Header
    const headerEl = document.createElement('div');
    headerEl.className = 'dialog-header';
    headerEl.style.cssText = `
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 16px 20px;
      border-bottom: 1px solid rgba(200, 168, 78, 0.15);
    `;

    const titleEl = document.createElement('h3');
    titleEl.style.cssText = 'margin: 0; font-size: 16px; color: #c8a84e; font-weight: 600;';
    titleEl.textContent = title;
    headerEl.appendChild(titleEl);

    if (closable) {
      const closeBtn = document.createElement('button');
      closeBtn.className = 'dialog-close-btn';
      closeBtn.innerHTML = '&times;';
      closeBtn.style.cssText = `
        background: none;
        border: none;
        color: #888;
        font-size: 22px;
        cursor: pointer;
        line-height: 1;
        padding: 0 4px;
        transition: color 0.2s;
      `;
      closeBtn.addEventListener('mouseenter', () => { closeBtn.style.color = '#e0d0f0'; });
      closeBtn.addEventListener('mouseleave', () => { closeBtn.style.color = '#888'; });
      closeBtn.addEventListener('click', () => this.closeDialog(id));
      headerEl.appendChild(closeBtn);
    }

    dialogEl.appendChild(headerEl);

    // Body
    const bodyEl = document.createElement('div');
    bodyEl.className = 'dialog-body';
    bodyEl.style.cssText = 'padding: 20px;';
    dialogEl.appendChild(bodyEl);

    // Footer
    const footerEl = document.createElement('div');
    footerEl.className = 'dialog-footer';
    footerEl.style.cssText = `
      display: flex;
      justify-content: flex-end;
      gap: 10px;
      padding: 16px 20px;
      border-top: 1px solid rgba(200, 168, 78, 0.15);
    `;
    dialogEl.appendChild(footerEl);

    return { id, dialogEl, headerEl, bodyEl, footerEl };
  }

  /**
   * Register a dialog as active and animate it in
   *
   * @param {object} dialogInfo - { id, dialogEl, resolve, closable, onClose }
   */
  _registerDialog(dialogInfo) {
    this.activeDialogs.push(dialogInfo);
    this._showOverlay();

    this.overlay.appendChild(dialogInfo.dialogEl);

    // Animate in
    requestAnimationFrame(() => {
      dialogInfo.dialogEl.style.opacity = '1';
      dialogInfo.dialogEl.style.transform = 'scale(1) translateY(0)';
    });

    // Focus first input if exists
    setTimeout(() => {
      const firstInput = dialogInfo.dialogEl.querySelector('input, textarea, select');
      if (firstInput) firstInput.focus();
    }, 100);

    if (dialogInfo.onOpen) dialogInfo.onOpen();
  }

  /**
   * Show a simple alert dialog with a message and a single button
   *
   * @param {string} title - Alert title
   * @param {string} message - Alert message (supports HTML)
   * @param {string} button - Button text (default: 'OK')
   * @returns {Promise<void>} Resolves when the button is clicked
   */
  alert(title, message, button = 'OK') {
    return new Promise((resolve) => {
      const { id, dialogEl, bodyEl, footerEl } = this._createDialogBox(title);

      // Message
      const msgEl = document.createElement('div');
      msgEl.style.cssText = 'color: #d0c0e0; line-height: 1.6;';
      msgEl.innerHTML = message;
      bodyEl.appendChild(msgEl);

      // Button
      const btn = this._createButton(button, 'primary');
      btn.addEventListener('click', () => {
        this.closeDialog(id);
        resolve();
      });
      footerEl.appendChild(btn);

      this._registerDialog({
        id,
        dialogEl,
        resolve: () => resolve(),
        closable: true,
        onClose: () => resolve()
      });
    });
  }

  /**
   * Show a confirmation dialog with confirm and cancel buttons
   *
   * @param {string} title - Confirmation title
   * @param {string} message - Confirmation message (supports HTML)
   * @param {string} confirmText - Confirm button text (default: 'Confirm')
   * @param {string} cancelText - Cancel button text (default: 'Cancel')
   * @returns {Promise<boolean>} Resolves true if confirmed, false if cancelled
   */
  confirm(title, message, confirmText = 'Confirm', cancelText = 'Cancel') {
    return new Promise((resolve) => {
      const { id, dialogEl, bodyEl, footerEl } = this._createDialogBox(title, { width: '400px' });

      // Message
      const msgEl = document.createElement('div');
      msgEl.style.cssText = 'color: #d0c0e0; line-height: 1.6;';
      msgEl.innerHTML = message;
      bodyEl.appendChild(msgEl);

      // Cancel button
      const cancelBtn = this._createButton(cancelText, 'secondary');
      cancelBtn.addEventListener('click', () => {
        this.closeDialog(id);
        resolve(false);
      });
      footerEl.appendChild(cancelBtn);

      // Confirm button
      const confirmBtn = this._createButton(confirmText, 'danger');
      confirmBtn.addEventListener('click', () => {
        this.closeDialog(id);
        resolve(true);
      });
      footerEl.appendChild(confirmBtn);

      this._registerDialog({
        id,
        dialogEl,
        resolve: () => resolve(false),
        closable: true,
        onClose: () => resolve(false)
      });
    });
  }

  /**
   * Show a text input dialog with an input field
   *
   * @param {string} title - Prompt title
   * @param {string} message - Prompt message/label
   * @param {string} defaultValue - Default input value
   * @param {string} placeholder - Input placeholder text
   * @returns {Promise<string|null>} Resolves with entered text or null if cancelled
   */
  prompt(title, message, defaultValue = '', placeholder = '') {
    return new Promise((resolve) => {
      const { id, dialogEl, bodyEl, footerEl } = this._createDialogBox(title);

      // Message
      if (message) {
        const msgEl = document.createElement('div');
        msgEl.style.cssText = 'color: #aaa; margin-bottom: 12px; font-size: 13px;';
        msgEl.textContent = message;
        bodyEl.appendChild(msgEl);
      }

      // Input
      const input = document.createElement('input');
      input.type = 'text';
      input.className = 'dialog-input';
      input.value = defaultValue;
      input.placeholder = placeholder;
      input.style.cssText = `
        width: 100%;
        padding: 10px 12px;
        background: rgba(0, 0, 0, 0.3);
        border: 1px solid rgba(200, 168, 78, 0.3);
        border-radius: 4px;
        color: #e0d0f0;
        font-size: 14px;
        outline: none;
        transition: border-color 0.2s;
        box-sizing: border-box;
      `;
      input.addEventListener('focus', () => { input.style.borderColor = 'rgba(200, 168, 78, 0.6)'; });
      input.addEventListener('blur', () => { input.style.borderColor = 'rgba(200, 168, 78, 0.3)'; });

      // Enter key submits
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          this.closeDialog(id);
          resolve(input.value);
        }
      });

      bodyEl.appendChild(input);

      // Cancel button
      const cancelBtn = this._createButton('Cancel', 'secondary');
      cancelBtn.addEventListener('click', () => {
        this.closeDialog(id);
        resolve(null);
      });
      footerEl.appendChild(cancelBtn);

      // OK button
      const okBtn = this._createButton('OK', 'primary');
      okBtn.addEventListener('click', () => {
        this.closeDialog(id);
        resolve(input.value);
      });
      footerEl.appendChild(okBtn);

      this._registerDialog({
        id,
        dialogEl,
        resolve: () => resolve(null),
        closable: true,
        onClose: () => resolve(null)
      });
    });
  }

  /**
   * Show a dynamic form dialog with multiple fields
   *
   * @param {string} title - Form title
   * @param {Array} fields - Array of field definitions
   *   Each field: { name, label, type, placeholder, options, required, value }
   *   Types: 'text', 'number', 'email', 'password', 'textarea', 'select', 'checkbox', 'range'
   * @returns {Promise<object|null>} Resolves with form data object or null if cancelled
   */
  showForm(title, fields) {
    return new Promise((resolve) => {
      const { id, dialogEl, bodyEl, footerEl } = this._createDialogBox(title, { width: '480px' });

      const formData = {};
      const fieldElements = {};

      // Build form fields
      fields.forEach(field => {
        const wrapper = document.createElement('div');
        wrapper.style.cssText = 'margin-bottom: 16px;';

        // Label
        if (field.label) {
          const label = document.createElement('label');
          label.style.cssText = 'display: block; color: #c8a84e; font-size: 12px; margin-bottom: 6px; text-transform: uppercase; letter-spacing: 0.5px;';
          label.textContent = field.label + (field.required ? ' *' : '');
          wrapper.appendChild(label);
        }

        let input;

        switch (field.type) {
          case 'textarea':
            input = document.createElement('textarea');
            input.rows = field.rows || 4;
            input.value = field.value || '';
            break;

          case 'select':
            input = document.createElement('select');
            if (field.options) {
              field.options.forEach(opt => {
                const option = document.createElement('option');
                option.value = typeof opt === 'object' ? opt.value : opt;
                option.textContent = typeof opt === 'object' ? opt.label : opt;
                if (field.value !== undefined && option.value === field.value) {
                  option.selected = true;
                }
                input.appendChild(option);
              });
            }
            break;

          case 'checkbox':
            input = document.createElement('input');
            input.type = 'checkbox';
            input.checked = field.value || false;
            input.style.cssText = 'margin-right: 8px;';
            if (field.label) {
              label.style.cssText = 'display: flex; align-items: center; color: #d0c0e0; font-size: 14px; text-transform: none; letter-spacing: 0;';
              label.prepend(input);
              input = wrapper; // Use wrapper as the "input" for value extraction
              fieldElements[field.name] = { isCheckboxWrapper: true, checkbox: input.querySelector('input[type="checkbox"]') };
              bodyEl.appendChild(wrapper);
              return;
            }
            break;

          case 'range':
            input = document.createElement('input');
            input.type = 'range';
            input.min = field.min || 0;
            input.max = field.max || 100;
            input.step = field.step || 1;
            input.value = field.value || 0;

            const rangeValue = document.createElement('span');
            rangeValue.style.cssText = 'color: #c8a84e; margin-left: 8px; font-size: 13px;';
            rangeValue.textContent = input.value;
            input.addEventListener('input', () => { rangeValue.textContent = input.value; });

            const rangeWrapper = document.createElement('div');
            rangeWrapper.style.cssText = 'display: flex; align-items: center;';
            rangeWrapper.appendChild(input);
            rangeWrapper.appendChild(rangeValue);
            bodyEl.appendChild(wrapper);
            wrapper.appendChild(rangeWrapper);
            fieldElements[field.name] = { element: input, type: 'range' };
            return;

          default:
            input = document.createElement('input');
            input.type = field.type || 'text';
            input.value = field.value || '';
        }

        if (input && !fieldElements[field.name]) {
          input.style.cssText = `
            width: 100%;
            padding: 10px 12px;
            background: rgba(0, 0, 0, 0.3);
            border: 1px solid rgba(200, 168, 78, 0.3);
            border-radius: 4px;
            color: #e0d0f0;
            font-size: 14px;
            outline: none;
            transition: border-color 0.2s;
            box-sizing: border-box;
            font-family: inherit;
          `;

          if (field.placeholder) input.placeholder = field.placeholder;
          if (field.required) input.required = true;

          input.addEventListener('focus', () => { input.style.borderColor = 'rgba(200, 168, 78, 0.6)'; });
          input.addEventListener('blur', () => { input.style.borderColor = 'rgba(200, 168, 78, 0.3)'; });

          wrapper.appendChild(input);
          fieldElements[field.name] = { element: input, type: field.type || 'text' };
        }

        bodyEl.appendChild(wrapper);
      });

      // Validation helper
      const validate = () => {
        for (const [name, fieldInfo] of Object.entries(fieldElements)) {
          if (fieldInfo.isCheckboxWrapper) continue;
          const fieldDef = fields.find(f => f.name === name);
          if (fieldDef?.required) {
            const val = fieldInfo.element.value.trim();
            if (!val) {
              fieldInfo.element.style.borderColor = '#cc4444';
              fieldInfo.element.focus();
              return false;
            }
          }
        }
        return true;
      };

      // Cancel button
      const cancelBtn = this._createButton('Cancel', 'secondary');
      cancelBtn.addEventListener('click', () => {
        this.closeDialog(id);
        resolve(null);
      });
      footerEl.appendChild(cancelBtn);

      // Submit button
      const submitBtn = this._createButton('Submit', 'primary');
      submitBtn.addEventListener('click', () => {
        if (!validate()) return;

        // Collect form data
        for (const [name, fieldInfo] of Object.entries(fieldElements)) {
          if (fieldInfo.isCheckboxWrapper) {
            formData[name] = fieldInfo.checkbox.checked;
          } else if (fieldInfo.type === 'checkbox') {
            formData[name] = fieldInfo.element.checked;
          } else if (fieldInfo.type === 'number' || fieldInfo.type === 'range') {
            formData[name] = Number(fieldInfo.element.value);
          } else {
            formData[name] = fieldInfo.element.value;
          }
        }

        this.closeDialog(id);
        resolve(formData);
      });
      footerEl.appendChild(submitBtn);

      this._registerDialog({
        id,
        dialogEl,
        resolve: () => resolve(null),
        closable: true,
        onClose: () => resolve(null)
      });
    });
  }

  /**
   * Show a multi-step wizard dialog
   *
   * @param {string} title - Wizard title
   * @param {Array} steps - Array of step definitions
   *   Each step: { title, content, fields, onNext, onBack, validate }
   * @returns {Promise<object|null>} Resolves with all step data or null if cancelled
   */
  showWizard(title, steps) {
    return new Promise((resolve) => {
      if (!steps || steps.length === 0) {
        resolve(null);
        return;
      }

      const allData = {};
      let currentStep = 0;

      const { id, dialogEl, bodyEl, footerEl } = this._createDialogBox(title, { width: '520px' });

      // Progress bar
      const progressContainer = document.createElement('div');
      progressContainer.style.cssText = 'padding: 0 20px 16px;';
      dialogEl.insertBefore(progressContainer, bodyEl);

      const renderStep = () => {
        const step = steps[currentStep];
        if (!step) return;

        // Update progress
        progressContainer.innerHTML = '';
        const progressBar = document.createElement('div');
        progressBar.style.cssText = `
          display: flex;
          align-items: center;
          gap: 4px;
        `;
        steps.forEach((_, i) => {
          const dot = document.createElement('div');
          dot.style.cssText = `
            flex: 1;
            height: 4px;
            border-radius: 2px;
            background: ${i <= currentStep ? 'rgba(200, 168, 78, 0.6)' : 'rgba(255,255,255,0.1)'};
            transition: background 0.3s;
          `;
          progressBar.appendChild(dot);
        });
        progressContainer.appendChild(progressBar);

        const stepLabel = document.createElement('div');
        stepLabel.style.cssText = 'color: #888; font-size: 11px; margin-top: 6px; text-align: center;';
        stepLabel.textContent = `Step ${currentStep + 1} of ${steps.length}: ${step.title}`;
        progressContainer.appendChild(stepLabel);

        // Update header title
        const headerTitle = dialogEl.querySelector('.dialog-header h3');
        if (headerTitle) headerTitle.textContent = `${title} - ${step.title}`;

        // Clear body
        bodyEl.innerHTML = '';

        // Step content
        if (step.content) {
          const contentEl = document.createElement('div');
          contentEl.style.cssText = 'color: #d0c0e0; line-height: 1.6; margin-bottom: 16px;';
          contentEl.innerHTML = step.content;
          bodyEl.appendChild(contentEl);
        }

        // Step fields
        let stepFields = {};
        if (step.fields && step.fields.length > 0) {
          step.fields.forEach(field => {
            const wrapper = document.createElement('div');
            wrapper.style.cssText = 'margin-bottom: 12px;';

            if (field.label) {
              const label = document.createElement('label');
              label.style.cssText = 'display: block; color: #c8a84e; font-size: 12px; margin-bottom: 4px;';
              label.textContent = field.label;
              wrapper.appendChild(label);
            }

            const input = document.createElement('input');
            input.type = field.type || 'text';
            input.value = allData[field.name] || field.value || '';
            if (field.placeholder) input.placeholder = field.placeholder;
            input.style.cssText = `
              width: 100%;
              padding: 8px 10px;
              background: rgba(0, 0, 0, 0.3);
              border: 1px solid rgba(200, 168, 78, 0.3);
              border-radius: 4px;
              color: #e0d0f0;
              font-size: 13px;
              outline: none;
              box-sizing: border-box;
            `;
            input.addEventListener('keydown', (e) => {
              if (e.key === 'Enter') {
                footerEl.querySelector('.btn-primary')?.click();
              }
            });

            wrapper.appendChild(input);
            bodyEl.appendChild(wrapper);
            stepFields[field.name] = input;
          });
        }

        // Clear footer
        footerEl.innerHTML = '';

        // Previous button
        if (currentStep > 0) {
          const prevBtn = this._createButton('Previous', 'secondary');
          prevBtn.addEventListener('click', () => {
            // Save current step data
            for (const [name, input] of Object.entries(stepFields)) {
              allData[name] = input.value;
            }
            if (step.onBack) step.onBack(allData);
            currentStep--;
            renderStep();
          });
          footerEl.appendChild(prevBtn);
        }

        // Next / Finish button
        const nextBtn = this._createButton(
          currentStep === steps.length - 1 ? 'Finish' : 'Next',
          'primary'
        );
        nextBtn.addEventListener('click', () => {
          // Validate
          if (step.validate) {
            const currentData = {};
            for (const [name, input] of Object.entries(stepFields)) {
              currentData[name] = input.value;
            }
            if (!step.validate(currentData)) return;
          }

          // Save current step data
          for (const [name, input] of Object.entries(stepFields)) {
            allData[name] = input.value;
          }

          if (step.onNext) step.onNext(allData);

          if (currentStep === steps.length - 1) {
            this.closeDialog(id);
            resolve(allData);
          } else {
            currentStep++;
            renderStep();
          }
        });
        footerEl.appendChild(nextBtn);
      };

      // Cancel button
      const cancelBtn = this._createButton('Cancel', 'secondary');
      cancelBtn.addEventListener('click', () => {
        this.closeDialog(id);
        resolve(null);
      });
      footerEl.appendChild(cancelBtn);

      renderStep();

      this._registerDialog({
        id,
        dialogEl,
        resolve: () => resolve(null),
        closable: true,
        onClose: () => resolve(null)
      });
    });
  }

  /**
   * Show a custom dialog with arbitrary HTML content
   *
   * @param {string|HTMLElement} content - HTML string or DOM element
   * @param {object} options - Dialog options
   *   { title, width, height, closable, onOpen, onClose, buttons }
   *   buttons: [{ label, type, callback }]
   * @returns {Promise<object>} Resolves with { action, data } when closed
   */
  showCustom(content, options = {}) {
    return new Promise((resolve) => {
      const { id, dialogEl, bodyEl, footerEl } = this._createDialogBox(
        options.title || 'Dialog',
        {
          width: options.width || '500px',
          height: options.height || 'auto',
          closable: options.closable !== false
        }
      );

      // Content
      if (typeof content === 'string') {
        bodyEl.innerHTML = content;
      } else if (content instanceof HTMLElement) {
        bodyEl.appendChild(content);
      }

      // Custom buttons
      if (options.buttons && options.buttons.length > 0) {
        options.buttons.forEach(btnDef => {
          const btn = this._createButton(btnDef.label, btnDef.type || 'secondary');
          btn.addEventListener('click', () => {
            if (btnDef.callback) {
              const result = btnDef.callback();
              if (result !== undefined) {
                this.closeDialog(id);
                resolve({ action: btnDef.label, data: result });
                return;
              }
            }
            this.closeDialog(id);
            resolve({ action: btnDef.label, data: null });
          });
          footerEl.appendChild(btn);
        });
      } else {
        // Default close button
        const closeBtn = this._createButton('Close', 'primary');
        closeBtn.addEventListener('click', () => {
          this.closeDialog(id);
          resolve({ action: 'close', data: null });
        });
        footerEl.appendChild(closeBtn);
      }

      this._registerDialog({
        id,
        dialogEl,
        resolve: () => resolve({ action: 'closed', data: null }),
        closable: options.closable !== false,
        onOpen: options.onOpen,
        onClose: options.onClose
      });
    });
  }

  /**
   * Close a specific dialog by ID
   *
   * @param {string} id - The dialog ID
   */
  closeDialog(id) {
    const index = this.activeDialogs.findIndex(d => d.id === id);
    if (index === -1) return;

    const dialog = this.activeDialogs[index];

    // Animate out
    dialog.dialogEl.style.opacity = '0';
    dialog.dialogEl.style.transform = 'scale(0.95) translateY(-10px)';

    setTimeout(() => {
      if (dialog.dialogEl.parentNode) {
        dialog.dialogEl.parentNode.removeChild(dialog.dialogEl);
      }
    }, 200);

    if (dialog.onClose) dialog.onClose();

    this.activeDialogs.splice(index, 1);
    this._hideOverlayIfEmpty();
  }

  /**
   * Close all active dialogs
   */
  closeAll() {
    [...this.activeDialogs].forEach(dialog => {
      if (dialog.dialogEl.parentNode) {
        dialog.dialogEl.parentNode.removeChild(dialog.dialogEl);
      }
      if (dialog.onClose) dialog.onClose();
    });
    this.activeDialogs = [];
    this._hideOverlayIfEmpty();
  }

  /**
   * Close the most recent (top) dialog
   */
  closeLast() {
    if (this.activeDialogs.length === 0) return;
    const topDialog = this.activeDialogs[this.activeDialogs.length - 1];
    this.closeDialog(topDialog.id);
  }

  /**
   * Create a styled button element
   *
   * @param {string} text - Button text
   * @param {string} type - Button type: 'primary', 'secondary', 'danger'
   * @returns {HTMLButtonElement}
   */
  _createButton(text, type = 'secondary') {
    const btn = document.createElement('button');
    btn.className = `dialog-btn dialog-btn-${type}`;
    btn.textContent = text;

    const styles = {
      primary: {
        background: 'rgba(200, 168, 78, 0.8)',
        color: '#1a1520',
        border: '1px solid rgba(200, 168, 78, 0.6)'
      },
      secondary: {
        background: 'rgba(255, 255, 255, 0.08)',
        color: '#d0c0e0',
        border: '1px solid rgba(255, 255, 255, 0.15)'
      },
      danger: {
        background: 'rgba(204, 68, 68, 0.8)',
        color: '#fff',
        border: '1px solid rgba(204, 68, 68, 0.6)'
      }
    };

    const style = styles[type] || styles.secondary;
    btn.style.cssText = `
      padding: 8px 20px;
      border-radius: 4px;
      font-size: 13px;
      cursor: pointer;
      transition: all 0.2s;
      font-family: inherit;
      background: ${style.background};
      color: ${style.color};
      border: ${style.border};
    `;

    btn.addEventListener('mouseenter', () => {
      btn.style.filter = 'brightness(1.2)';
    });
    btn.addEventListener('mouseleave', () => {
      btn.style.filter = 'brightness(1)';
    });

    return btn;
  }

  /**
   * Get the number of currently active dialogs
   */
  getActiveCount() {
    return this.activeDialogs.length;
  }

  /**
   * Check if any dialog is currently open
   */
  hasActiveDialog() {
    return this.activeDialogs.length > 0;
  }

  /**
   * Clean up all resources (for page unload or full reset)
   */
  destroy() {
    this.closeAll();
    if (this.escapeHandler) {
      document.removeEventListener('keydown', this.escapeHandler);
    }
    if (this.overlay && this.overlay.parentNode) {
      this.overlay.parentNode.removeChild(this.overlay);
    }
    this.overlay = null;
    this.activeDialogs = [];
  }
}

window.DialogManager = new DialogManager();
