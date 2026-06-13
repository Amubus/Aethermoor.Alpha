/**
 * Aethermoor Admin Panel - Dynamic Form Builder Component
 * Generate forms from JSON schema, validation, submit handling, error display
 */

(function() {
    'use strict';

    /**
     * Build a form from a JSON schema
     * @param {string} containerId - Target container element ID
     * @param {Object} schema - Form schema definition
     * @param {Object} [initialData] - Initial form values
     * @param {Function} [onSubmit] - Submit handler
     * @returns {Object} Form API
     */
    function buildForm(containerId, schema, initialData = {}, onSubmit) {
        const container = document.getElementById(containerId);
        if (!container) {
            console.error(`Container #${containerId} not found`);
            return null;
        }

        const errors = {};
        const fieldValues = { ...initialData };

        /**
         * Render the form
         */
        function render() {
            let html = `<form class="dynamic-form" novalidate>`;

            if (schema.title) {
                html += `<h3 style="color: var(--gold-primary); margin-bottom: 20px;">${escapeHtml(schema.title)}</h3>`;
            }

            if (schema.description) {
                html += `<p style="color: var(--text-secondary); margin-bottom: 20px;">${escapeHtml(schema.description)}</p>`;
            }

            schema.fields.forEach(field => {
                html += renderField(field);
            });

            // Submit button
            html += `<div class="form-actions">`;
            if (schema.submitLabel) {
                html += `<button type="submit" class="btn btn-primary">${escapeHtml(schema.submitLabel)}</button>`;
            } else {
                html += `<button type="submit" class="btn btn-primary"><i class="fas fa-save"></i> Submit</button>`;
            }
            if (schema.cancelLabel) {
                html += `<button type="button" class="btn btn-secondary form-cancel-btn">${escapeHtml(schema.cancelLabel)}</button>`;
            }
            html += `</div></form>`;

            container.innerHTML = html;
            attachListeners();
        }

        /**
         * Render a single field
         */
        function renderField(field) {
            const value = fieldValues[field.name] ?? field.default ?? '';
            const error = errors[field.name];
            const required = field.required ? 'required' : '';
            const disabled = field.disabled ? 'disabled' : '';
            const readonly = field.readonly ? 'readonly' : '';

            let html = `<div class="form-group" id="field-group-${field.name}">`;

            // Label
            if (field.label !== false) {
                html += `<label for="field-${field.name}">`;
                html += escapeHtml(field.label || field.name);
                if (field.required) html += ` <span style="color: var(--danger);">*</span>`;
                html += `</label>`;
            }

            // Input based on type
            switch (field.type) {
                case 'text':
                case 'email':
                case 'password':
                case 'url':
                case 'tel':
                    html += `<input type="${field.type}" id="field-${field.name}" name="${field.name}" value="${escapeHtml(String(value))}" ${required} ${disabled} ${readonly} placeholder="${escapeHtml(field.placeholder || '')}" ${field.minlength ? `minlength="${field.minlength}"` : ''} ${field.maxlength ? `maxlength="${field.maxlength}"` : ''} ${field.pattern ? `pattern="${field.pattern}"` : ''}>`;
                    break;

                case 'number':
                    html += `<input type="number" id="field-${field.name}" name="${field.name}" value="${value}" ${required} ${disabled} ${readonly} step="${field.step || 1}" min="${field.min ?? ''}" max="${field.max ?? ''}" placeholder="${escapeHtml(field.placeholder || '')}">`;
                    break;

                case 'textarea':
                    html += `<textarea id="field-${field.name}" name="${field.name}" rows="${field.rows || 4}" ${required} ${disabled} ${readonly} placeholder="${escapeHtml(field.placeholder || '')}">${escapeHtml(String(value))}</textarea>`;
                    break;

                case 'select':
                    html += `<select id="field-${field.name}" name="${field.name}" ${required} ${disabled} ${readonly}>`;
                    if (field.placeholder) {
                        html += `<option value="">${escapeHtml(field.placeholder)}</option>`;
                    }
                    const options = typeof field.options === 'function' ? field.options() : field.options;
                    options.forEach(opt => {
                        const optValue = typeof opt === 'object' ? opt.value : opt;
                        const optLabel = typeof opt === 'object' ? opt.label : opt;
                        const selected = String(value) === String(optValue) ? 'selected' : '';
                        html += `<option value="${escapeHtml(String(optValue))}" ${selected}>${escapeHtml(optLabel)}</option>`;
                    });
                    html += `</select>`;
                    break;

                case 'checkbox':
                    html += `<label class="checkbox-label">`;
                    html += `<input type="checkbox" id="field-${field.name}" name="${field.name}" ${value ? 'checked' : ''} ${disabled}>`;
                    html += escapeHtml(field.checkboxLabel || field.label || field.name);
                    html += `</label>`;
                    break;

                case 'date':
                    html += `<input type="date" id="field-${field.name}" name="${field.name}" value="${escapeHtml(String(value))}" ${required} ${disabled} ${readonly}>`;
                    break;

                case 'datetime':
                    html += `<input type="datetime-local" id="field-${field.name}" name="${field.name}" value="${escapeHtml(String(value))}" ${required} ${disabled} ${readonly}>`;
                    break;

                case 'color':
                    html += `<input type="color" id="field-${field.name}" name="${field.name}" value="${escapeHtml(String(value))}" ${disabled}>`;
                    break;

                case 'file':
                    html += `<input type="file" id="field-${field.name}" name="${field.name}" ${required ? 'required' : ''} ${disabled} ${field.accept ? `accept="${field.accept}"` : ''}>`;
                    break;

                case 'hidden':
                    html += `<input type="hidden" id="field-${field.name}" name="${field.name}" value="${escapeHtml(String(value))}">`;
                    break;

                case 'html':
                    html += `<div>${field.html || ''}</div>`;
                    break;

                default:
                    html += `<input type="text" id="field-${field.name}" name="${field.name}" value="${escapeHtml(String(value))}" ${required} ${disabled} ${readonly} placeholder="${escapeHtml(field.placeholder || '')}">`;
            }

            // Error message
            if (error) {
                html += `<div class="error-text">${escapeHtml(error)}</div>`;
            }

            // Help text
            if (field.help) {
                html += `<small style="color: var(--text-muted); display: block; margin-top: 4px;">${escapeHtml(field.help)}</small>`;
            }

            html += `</div>`;
            return html;
        }

        /**
         * Attach event listeners
         */
        function attachListeners() {
            const form = container.querySelector('.dynamic-form');
            if (!form) return;

            // Field change handlers
            schema.fields.forEach(field => {
                const el = document.getElementById(`field-${field.name}`);
                if (!el) return;

                const eventType = field.type === 'checkbox' ? 'change' : 'input';
                el.addEventListener(eventType, () => {
                    if (field.type === 'checkbox') {
                        fieldValues[field.name] = el.checked;
                    } else {
                        fieldValues[field.name] = el.value;
                    }

                    // Clear error on input
                    if (errors[field.name]) {
                        delete errors[field.name];
                        const errorEl = document.querySelector(`#field-group-${field.name} .error-text`);
                        if (errorEl) errorEl.remove();
                    }

                    if (typeof field.onChange === 'function') {
                        field.onChange(fieldValues[field.name], fieldValues);
                    }
                });
            });

            // Cancel button
            const cancelBtn = container.querySelector('.form-cancel-btn');
            if (cancelBtn && schema.onCancel) {
                cancelBtn.addEventListener('click', schema.onCancel);
            }

            // Form submit
            form.addEventListener('submit', async (e) => {
                e.preventDefault();

                // Collect values
                schema.fields.forEach(field => {
                    const el = document.getElementById(`field-${field.name}`);
                    if (!el) return;

                    if (field.type === 'checkbox') {
                        fieldValues[field.name] = el.checked;
                    } else if (field.type === 'number') {
                        fieldValues[field.name] = el.value === '' ? null : parseFloat(el.value);
                    } else {
                        fieldValues[field.name] = el.value;
                    }
                });

                // Validate
                const validationErrors = validate(schema.fields, fieldValues);
                if (Object.keys(validationErrors).length > 0) {
                    Object.assign(errors, validationErrors);
                    render();
                    return;
                }

                // Submit
                if (typeof onSubmit === 'function') {
                    try {
                        await onSubmit(fieldValues);
                    } catch (error) {
                        if (window.showToast) {
                            window.showToast('error', 'Submit Failed', error.message);
                        }
                    }
                }
            });
        }

        /**
         * Validate form fields
         */
        function validate(fields, values) {
            const errs = {};

            fields.forEach(field => {
                const value = values[field.name];

                // Required check
                if (field.required) {
                    if (field.type === 'checkbox') {
                        // Checkbox required means it must be checked
                    } else if (value === null || value === undefined || String(value).trim() === '') {
                        errs[field.name] = field.requiredMessage || `${field.label || field.name} is required`;
                        return;
                    }
                }

                // Min length
                if (field.minlength && typeof value === 'string' && value.length < field.minlength) {
                    errs[field.name] = `Minimum ${field.minlength} characters required`;
                    return;
                }

                // Max length
                if (field.maxlength && typeof value === 'string' && value.length > field.maxlength) {
                    errs[field.name] = `Maximum ${field.maxlength} characters allowed`;
                    return;
                }

                // Min value
                if (field.min !== undefined && typeof value === 'number' && value < field.min) {
                    errs[field.name] = `Minimum value is ${field.min}`;
                    return;
                }

                // Max value
                if (field.max !== undefined && typeof value === 'number' && value > field.max) {
                    errs[field.name] = `Maximum value is ${field.max}`;
                    return;
                }

                // Pattern
                if (field.pattern && typeof value === 'string' && value) {
                    const regex = new RegExp(field.pattern);
                    if (!regex.test(value)) {
                        errs[field.name] = field.patternMessage || `Invalid format`;
                        return;
                    }
                }

                // Custom validator
                if (typeof field.validate === 'function') {
                    const customError = field.validate(value, values);
                    if (customError) {
                        errs[field.name] = customError;
                    }
                }
            });

            return errs;
        }

        /**
         * Get current form values
         */
        function getValues() {
            return { ...fieldValues };
        }

        /**
         * Set form values
         */
        function setValues(values) {
            Object.assign(fieldValues, values);
            render();
        }

        /**
         * Reset form
         */
        function reset() {
            Object.keys(errors).forEach(key => delete errors[key]);
            schema.fields.forEach(field => {
                fieldValues[field.name] = field.default ?? '';
            });
            render();
        }

        // Initial render
        render();

        return {
            getValues,
            setValues,
            reset,
            render,
            getErrors: () => ({ ...errors })
        };
    }

    /**
     * Escape HTML
     */
    function escapeHtml(str) {
        if (!str) return '';
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }

    window.AdminForm = { buildForm };
})();
