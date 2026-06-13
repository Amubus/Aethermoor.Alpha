/**
 * Aethermoor Admin Panel - Simple Chart Rendering Component
 * Bar charts, line charts, pie charts using Canvas
 * Configurable colors, labels, tooltips
 */

(function() {
    'use strict';

    /**
     * Create a chart instance
     * @param {HTMLCanvasElement|string} canvas - Canvas element or ID
     * @param {Object} config - Chart configuration
     * @returns {Object} Chart API
     */
    function AdminChart(canvas, config) {
        const el = typeof canvas === 'string' ? document.getElementById(canvas) : canvas;
        if (!el) {
            console.error('Chart canvas not found');
            return null;
        }

        const ctx = el.getContext('2d');
        const dpr = window.devicePixelRatio || 1;

        // Set actual size in memory (scaled for retina)
        const rect = el.getBoundingClientRect();
        el.width = rect.width * dpr;
        el.height = (parseInt(el.getAttribute('height')) || rect.height) * dpr;
        ctx.scale(dpr, dpr);

        const width = rect.width;
        const height = parseInt(el.getAttribute('height')) || rect.height;

        const defaults = {
            type: 'bar',
            labels: [],
            datasets: [],
            options: {
                showGrid: true,
                gridColor: 'rgba(255, 255, 255, 0.05)',
                textColor: '#a0a0b0',
                fontSize: 11,
                padding: { top: 20, right: 20, bottom: 40, left: 50 },
                legendPosition: 'top',
                showLegend: true,
                barWidth: 0.6,
                lineTension: 0.3,
                fillOpacity: 0.1,
                animationDuration: 500
            }
        };

        const chartConfig = deepMerge(defaults, config);
        let tooltip = null;
        let animationProgress = 0;
        let animationId = null;

        /**
         * Draw the chart
         */
        function draw() {
            ctx.clearRect(0, 0, width, height);

            switch (chartConfig.type) {
                case 'bar':
                    drawBarChart();
                    break;
                case 'line':
                    drawLineChart();
                    break;
                case 'pie':
                    drawPieChart();
                    break;
                default:
                    drawBarChart();
            }
        }

        /**
         * Draw a bar chart
         */
        function drawBarChart() {
            const { padding, textColor, fontSize, showGrid, gridColor, barWidth } = chartConfig.options;
            const chartWidth = width - padding.left - padding.right;
            const chartHeight = height - padding.top - padding.bottom;

            const allValues = chartConfig.datasets.flatMap(ds => ds.data);
            const maxVal = Math.max(...allValues, 1);
            const labels = chartConfig.labels;
            const barCount = labels.length;
            const groupWidth = chartWidth / barCount;
            const barW = (groupWidth * barWidth) / chartConfig.datasets.length;

            // Grid lines
            if (showGrid) {
                ctx.strokeStyle = gridColor;
                ctx.lineWidth = 1;
                const gridLines = 5;
                for (let i = 0; i <= gridLines; i++) {
                    const y = padding.top + (chartHeight / gridLines) * i;
                    ctx.beginPath();
                    ctx.moveTo(padding.left, y);
                    ctx.lineTo(width - padding.right, y);
                    ctx.stroke();

                    // Y-axis labels
                    const val = maxVal - (maxVal / gridLines) * i;
                    ctx.fillStyle = textColor;
                    ctx.font = `${fontSize}px sans-serif`;
                    ctx.textAlign = 'right';
                    ctx.textBaseline = 'middle';
                    ctx.fillText(formatNumber(val), padding.left - 8, y);
                }
            }

            // Bars
            chartConfig.datasets.forEach((dataset, dsIdx) => {
                dataset.data.forEach((val, i) => {
                    const barHeight = (val / maxVal) * chartHeight * animationProgress;
                    const x = padding.left + groupWidth * i + (groupWidth * barWidth) / chartConfig.datasets.length * dsIdx + (groupWidth * (1 - barWidth)) / 2;
                    const y = padding.top + chartHeight - barHeight;

                    // Bar gradient
                    const gradient = ctx.createLinearGradient(x, y, x, padding.top + chartHeight);
                    gradient.addColorStop(0, dataset.borderColor || dataset.backgroundColor || '#ffd700');
                    gradient.addColorStop(1, dataset.backgroundColor || dataset.borderColor || '#4a0e4e');

                    ctx.fillStyle = gradient;
                    ctx.beginPath();
                    const radius = Math.min(4, barW / 2);
                    ctx.moveTo(x + radius, y);
                    ctx.lineTo(x + barW - radius, y);
                    ctx.quadraticCurveTo(x + barW, y, x + barW, y + radius);
                    ctx.lineTo(x + barW, padding.top + chartHeight);
                    ctx.lineTo(x, padding.top + chartHeight);
                    ctx.lineTo(x, y + radius);
                    ctx.quadraticCurveTo(x, y, x + radius, y);
                    ctx.fill();
                });
            });

            // X-axis labels
            ctx.fillStyle = textColor;
            ctx.font = `${fontSize}px sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'top';
            labels.forEach((label, i) => {
                const x = padding.left + groupWidth * i + groupWidth / 2;
                ctx.save();
                ctx.translate(x, padding.top + chartHeight + 8);
                ctx.rotate(-0.3);
                ctx.fillText(label, 0, 0);
                ctx.restore();
            });

            // Legend
            if (chartConfig.options.showLegend && chartConfig.datasets.length > 1) {
                drawLegend();
            }

            // Store bar positions for tooltip
            chartConfig._hitAreas = [];
            chartConfig.datasets.forEach((dataset, dsIdx) => {
                dataset.data.forEach((val, i) => {
                    const barHeight = (val / maxVal) * chartHeight;
                    const x = padding.left + groupWidth * i + (groupWidth * barWidth) / chartConfig.datasets.length * dsIdx + (groupWidth * (1 - barWidth)) / 2;
                    const y = padding.top + chartHeight - barHeight;
                    chartConfig._hitAreas.push({
                        x, y, w: barW, h: barHeight,
                        label: labels[i],
                        dataset: dataset.label,
                        value: val
                    });
                });
            });
        }

        /**
         * Draw a line chart
         */
        function drawLineChart() {
            const { padding, textColor, fontSize, showGrid, gridColor, lineTension, fillOpacity } = chartConfig.options;
            const chartWidth = width - padding.left - padding.right;
            const chartHeight = height - padding.top - padding.bottom;

            const allValues = chartConfig.datasets.flatMap(ds => ds.data);
            const maxVal = Math.max(...allValues, 1);
            const minVal = Math.min(...allValues, 0);
            const range = maxVal - minVal || 1;
            const labels = chartConfig.labels;
            const pointCount = labels.length;

            // Grid lines
            if (showGrid) {
                ctx.strokeStyle = gridColor;
                ctx.lineWidth = 1;
                const gridLines = 5;
                for (let i = 0; i <= gridLines; i++) {
                    const y = padding.top + (chartHeight / gridLines) * i;
                    ctx.beginPath();
                    ctx.moveTo(padding.left, y);
                    ctx.lineTo(width - padding.right, y);
                    ctx.stroke();

                    const val = maxVal - (range / gridLines) * i;
                    ctx.fillStyle = textColor;
                    ctx.font = `${fontSize}px sans-serif`;
                    ctx.textAlign = 'right';
                    ctx.textBaseline = 'middle';
                    ctx.fillText(formatNumber(val), padding.left - 8, y);
                }
            }

            // Lines
            chartConfig._hitAreas = [];
            chartConfig.datasets.forEach((dataset) => {
                const points = dataset.data.map((val, i) => ({
                    x: padding.left + (chartWidth / (pointCount - 1 || 1)) * i,
                    y: padding.top + chartHeight - ((val - minVal) / range) * chartHeight * animationProgress
                }));

                if (points.length < 2) return;

                // Fill area
                if (dataset.fill) {
                    ctx.beginPath();
                    ctx.moveTo(points[0].x, padding.top + chartHeight);
                    drawSmoothLine(ctx, points, lineTension);
                    ctx.lineTo(points[points.length - 1].x, padding.top + chartHeight);
                    ctx.closePath();
                    ctx.fillStyle = dataset.backgroundColor || 'rgba(255, 215, 0, 0.1)';
                    ctx.fill();
                }

                // Line
                ctx.beginPath();
                drawSmoothLine(ctx, points, lineTension);
                ctx.strokeStyle = dataset.borderColor || '#ffd700';
                ctx.lineWidth = 2;
                ctx.stroke();

                // Points
                points.forEach((pt, i) => {
                    ctx.beginPath();
                    ctx.arc(pt.x, pt.y, 3, 0, Math.PI * 2);
                    ctx.fillStyle = dataset.borderColor || '#ffd700';
                    ctx.fill();
                    ctx.strokeStyle = '#1a1a2e';
                    ctx.lineWidth = 1;
                    ctx.stroke();

                    chartConfig._hitAreas.push({
                        x: pt.x - 10, y: pt.y - 10, w: 20, h: 20,
                        label: labels[i],
                        dataset: dataset.label,
                        value: dataset.data[i]
                    });
                });
            });

            // X-axis labels
            ctx.fillStyle = textColor;
            ctx.font = `${fontSize}px sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'top';
            const step = Math.max(1, Math.floor(pointCount / 10));
            labels.forEach((label, i) => {
                if (i % step === 0 || i === pointCount - 1) {
                    const x = padding.left + (chartWidth / (pointCount - 1 || 1)) * i;
                    ctx.fillText(label, x, padding.top + chartHeight + 8);
                }
            });

            // Legend
            if (chartConfig.options.showLegend && chartConfig.datasets.length > 1) {
                drawLegend();
            }
        }

        /**
         * Draw a pie chart
         */
        function drawPieChart() {
            const centerX = width / 2;
            const centerY = height / 2;
            const radius = Math.min(width, height) / 2 - 40;

            const total = chartConfig.datasets[0].data.reduce((sum, v) => sum + v, 0);
            let startAngle = -Math.PI / 2;

            chartConfig._hitAreas = [];

            chartConfig.datasets[0].data.forEach((val, i) => {
                const sliceAngle = (val / total) * Math.PI * 2 * animationProgress;
                const endAngle = startAngle + sliceAngle;
                const color = chartConfig.datasets[0].backgroundColor[i] || '#888';

                // Draw slice
                ctx.beginPath();
                ctx.moveTo(centerX, centerY);
                ctx.arc(centerX, centerY, radius, startAngle, endAngle);
                ctx.closePath();
                ctx.fillStyle = color;
                ctx.fill();

                // Slice border
                ctx.strokeStyle = '#1a1a2e';
                ctx.lineWidth = 2;
                ctx.stroke();

                // Label
                if (sliceAngle > 0.2) {
                    const midAngle = startAngle + sliceAngle / 2;
                    const labelRadius = radius * 0.65;
                    const lx = centerX + Math.cos(midAngle) * labelRadius;
                    const ly = centerY + Math.sin(midAngle) * labelRadius;
                    const pct = ((val / total) * 100).toFixed(1);

                    ctx.fillStyle = '#fff';
                    ctx.font = 'bold 12px sans-serif';
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillText(`${pct}%`, lx, ly);
                }

                chartConfig._hitAreas.push({
                    cx: centerX, cy: centerY, r: radius,
                    startAngle, endAngle,
                    label: chartConfig.labels[i],
                    value: val,
                    color
                });

                startAngle = endAngle;
            });

            // Center hole (donut effect)
            ctx.beginPath();
            ctx.arc(centerX, centerY, radius * 0.4, 0, Math.PI * 2);
            ctx.fillStyle = '#1e1e3a';
            ctx.fill();

            // Center text
            ctx.fillStyle = '#ffd700';
            ctx.font = 'bold 18px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(formatNumber(total), centerX, centerY - 8);
            ctx.fillStyle = '#a0a0b0';
            ctx.font = '11px sans-serif';
            ctx.fillText('Total', centerX, centerY + 10);

            // Legend
            if (chartConfig.options.showLegend) {
                drawPieLegend();
            }
        }

        /**
         * Draw smooth line using bezier curves
         */
        function drawSmoothLine(ctx, points, tension) {
            if (points.length < 2) return;

            ctx.moveTo(points[0].x, points[0].y);

            for (let i = 0; i < points.length - 1; i++) {
                const p0 = points[Math.max(0, i - 1)];
                const p1 = points[i];
                const p2 = points[i + 1];
                const p3 = points[Math.min(points.length - 1, i + 2)];

                const cp1x = p1.x + (p2.x - p0.x) / 6 * tension;
                const cp1y = p1.y + (p2.y - p0.y) / 6 * tension;
                const cp2x = p2.x - (p3.x - p1.x) / 6 * tension;
                const cp2y = p2.y - (p3.y - p1.y) / 6 * tension;

                ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, p2.x, p2.y);
            }
        }

        /**
         * Draw legend for bar/line charts
         */
        function drawLegend() {
            const { textColor, fontSize } = chartConfig.options;
            const legendItems = chartConfig.datasets.map(ds => ({
                label: ds.label,
                color: ds.borderColor || ds.backgroundColor
            }));

            const itemWidth = legendItems.reduce((sum, item) => {
                return sum + ctx.measureText(item.label).width + 25;
            }, 0);

            let x = (width - itemWidth) / 2;
            const y = 8;

            legendItems.forEach(item => {
                ctx.fillStyle = item.color;
                ctx.fillRect(x, y, 12, 12);

                ctx.fillStyle = textColor;
                ctx.font = `${fontSize}px sans-serif`;
                ctx.textAlign = 'left';
                ctx.textBaseline = 'middle';
                ctx.fillText(item.label, x + 16, y + 6);

                x += ctx.measureText(item.label).width + 28;
            });
        }

        /**
         * Draw legend for pie charts
         */
        function drawPieLegend() {
            const { textColor, fontSize } = chartConfig.options;
            const legendItems = chartConfig.labels.map((label, i) => ({
                label,
                color: chartConfig.datasets[0].backgroundColor[i] || '#888',
                value: chartConfig.datasets[0].data[i]
            }));

            const legendWidth = 120;
            const startX = width - legendWidth - 15;
            let y = 30;

            legendItems.forEach(item => {
                ctx.fillStyle = item.color;
                ctx.fillRect(startX, y, 10, 10);

                ctx.fillStyle = textColor;
                ctx.font = `${fontSize}px sans-serif`;
                ctx.textAlign = 'left';
                ctx.textBaseline = 'middle';
                ctx.fillText(item.label, startX + 15, y + 5);

                y += 18;
            });
        }

        /**
         * Tooltip on mouse move
         */
        function handleMouseMove(e) {
            const rect = el.getBoundingClientRect();
            const mx = e.clientX - rect.left;
            const my = e.clientY - rect.top;

            let found = null;

            if (chartConfig.type === 'pie') {
                for (const area of (chartConfig._hitAreas || [])) {
                    const dx = mx - area.cx;
                    const dy = my - area.cy;
                    const dist = Math.sqrt(dx * dx + dy * dy);
                    if (dist <= area.r && dist >= area.r * 0.4) {
                        let angle = Math.atan2(dy, dx);
                        if (angle < area.startAngle) angle += Math.PI * 2;
                        if (angle >= area.startAngle && angle <= area.endAngle) {
                            found = area;
                            break;
                        }
                    }
                }
            } else {
                for (const area of (chartConfig._hitAreas || [])) {
                    if (mx >= area.x && mx <= area.x + area.w && my >= area.y && my <= area.y + area.h) {
                        found = area;
                        break;
                    }
                }
            }

            if (found) {
                tooltip = {
                    x: mx,
                    y: my,
                    text: `${found.label}${found.dataset ? ` (${found.dataset})` : ''}: ${formatNumber(found.value)}`,
                    color: found.color
                };
                draw();
                drawTooltip();
            } else if (tooltip) {
                tooltip = null;
                draw();
            }
        }

        /**
         * Draw tooltip
         */
        function drawTooltip() {
            if (!tooltip) return;

            const { textColor } = chartConfig.options;
            const padding = 8;
            const fontSize = 12;

            ctx.font = `${fontSize}px sans-serif`;
            const textWidth = ctx.measureText(tooltip.text).width;
            const boxWidth = textWidth + padding * 2;
            const boxHeight = fontSize + padding * 2;

            let tx = tooltip.x + 15;
            let ty = tooltip.y - boxHeight - 10;

            if (tx + boxWidth > width) tx = tooltip.x - boxWidth - 15;
            if (ty < 0) ty = tooltip.y + 15;

            // Background
            ctx.fillStyle = 'rgba(22, 33, 62, 0.95)';
            ctx.strokeStyle = '#4a0e4e';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.roundRect(tx, ty, boxWidth, boxHeight, 4);
            ctx.fill();
            ctx.stroke();

            // Color indicator
            if (tooltip.color) {
                ctx.fillStyle = tooltip.color;
                ctx.fillRect(tx + padding, ty + padding, 8, 8);
            }

            // Text
            ctx.fillStyle = textColor || '#e0e0e0';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            ctx.fillText(tooltip.text, tx + padding + 12, ty + boxHeight / 2);
        }

        /**
         * Animate chart drawing
         */
        function animate() {
            animationProgress = 0;
            const startTime = performance.now();
            const duration = chartConfig.options.animationDuration;

            function step(currentTime) {
                const elapsed = currentTime - startTime;
                animationProgress = Math.min(1, elapsed / duration);

                // Ease out cubic
                animationProgress = 1 - Math.pow(1 - animationProgress, 3);

                draw();

                if (animationProgress < 1) {
                    animationId = requestAnimationFrame(step);
                }
            }

            if (animationId) cancelAnimationFrame(animationId);
            animationId = requestAnimationFrame(step);
        }

        /**
         * Update chart data
         */
        function update(newConfig) {
            Object.assign(chartConfig, newConfig);
            animate();
        }

        /**
         * Destroy chart
         */
        function destroy() {
            if (animationId) cancelAnimationFrame(animationId);
            el.removeEventListener('mousemove', handleMouseMove);
            ctx.clearRect(0, 0, width, height);
        }

        // Setup
        el.addEventListener('mousemove', handleMouseMove);
        animate();

        return { draw, update, destroy };
    }

    /**
     * Deep merge objects
     */
    function deepMerge(target, source) {
        const result = { ...target };
        for (const key of Object.keys(source)) {
            if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
                result[key] = deepMerge(result[key] || {}, source[key]);
            } else {
                result[key] = source[key];
            }
        }
        return result;
    }

    /**
     * Format number
     */
    function formatNumber(num) {
        if (num === undefined || num === null) return '0';
        if (Number.isInteger(num)) return num.toLocaleString();
        return num.toFixed(1);
    }

    // Polyfill roundRect if needed
    if (!CanvasRenderingContext2D.prototype.roundRect) {
        CanvasRenderingContext2D.prototype.roundRect = function(x, y, w, h, r) {
            if (typeof r === 'number') r = [r];
            const radii = r.map(v => Math.min(v, w / 2, h / 2));
            const rad = radii[0] || 0;
            this.moveTo(x + rad, y);
            this.arcTo(x + w, y, x + w, y + h, rad);
            this.arcTo(x + w, y + h, x, y + h, rad);
            this.arcTo(x, y + h, x, y, rad);
            this.arcTo(x, y, x + w, y, rad);
            this.closePath();
        };
    }

    window.AdminChart = AdminChart;
})();
