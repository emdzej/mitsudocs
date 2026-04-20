<script lang="ts">
	import {
		getStrokes,
		addStroke,
		removeStroke,
		HIGHLIGHT_COLORS,
		highlightSettings,
		type HighlightColor,
	} from '$lib/stores/highlights.svelte';

	interface Props {
		/** Logical page ref or "#<physical>" */
		pageRef: string;
		/** Whether draw mode is active */
		drawing: boolean;
		/** Whether erase mode is active */
		erasing: boolean;
		/** Current selected color */
		color: HighlightColor;
		/** Natural image width */
		imgWidth: number;
		/** Natural image height */
		imgHeight: number;
	}

	let { pageRef, drawing, erasing, color, imgWidth, imgHeight }: Props = $props();

	const active = $derived(drawing || erasing);
	const strokes = $derived(getStrokes(pageRef));

	let currentPoints: [number, number][] = $state([]);
	let isDrawing = $state(false);
	let hoveredStrokeId: string | null = $state(null);
	let svgEl: SVGSVGElement | undefined = $state();

	function svgCoords(e: PointerEvent): [number, number] | null {
		if (!svgEl) return null;
		const rect = svgEl.getBoundingClientRect();
		const x = ((e.clientX - rect.left) / rect.width) * imgWidth;
		const y = ((e.clientY - rect.top) / rect.height) * imgHeight;
		return [Math.round(x), Math.round(y)];
	}

	function handlePointerDown(e: PointerEvent) {
		if (!drawing) return;
		if (e.button !== 0) return;
		const pt = svgCoords(e);
		if (!pt) return;
		e.preventDefault();
		e.stopPropagation();
		isDrawing = true;
		currentPoints = [pt];
		(e.target as Element)?.setPointerCapture?.(e.pointerId);
	}

	function handlePointerMove(e: PointerEvent) {
		if (!isDrawing) return;
		const pt = svgCoords(e);
		if (!pt) return;
		e.preventDefault();
		e.stopPropagation();
		const last = currentPoints[currentPoints.length - 1];
		const dx = pt[0] - last[0];
		const dy = pt[1] - last[1];
		if (dx * dx + dy * dy > 16) {
			currentPoints = [...currentPoints, pt];
		}
	}

	function handlePointerUp(e: PointerEvent) {
		if (!isDrawing) return;
		e.preventDefault();
		e.stopPropagation();
		isDrawing = false;
		if (currentPoints.length >= 2) {
			addStroke(pageRef, color, currentPoints);
		}
		currentPoints = [];
	}

	function handleStrokeClick(e: MouseEvent, strokeId: string) {
		if (!erasing) return;
		e.preventDefault();
		e.stopPropagation();
		removeStroke(pageRef, strokeId);
	}

	function pointsToPath(pts: [number, number][]): string {
		if (pts.length === 0) return '';
		let d = `M ${pts[0][0]} ${pts[0][1]}`;
		for (let i = 1; i < pts.length; i++) {
			d += ` L ${pts[i][0]} ${pts[i][1]}`;
		}
		return d;
	}

	const strokeWidth = $derived(Math.max(imgWidth, imgHeight) * 0.015);
</script>

{#if highlightSettings.visible || active}
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<svg
		bind:this={svgEl}
		class="absolute inset-0 w-full h-full {drawing ? 'cursor-crosshair z-20' : erasing ? 'cursor-pointer z-20' : 'pointer-events-none z-5'}"
		viewBox="0 0 {imgWidth} {imgHeight}"
		preserveAspectRatio="none"
		onpointerdown={handlePointerDown}
		onpointermove={handlePointerMove}
		onpointerup={handlePointerUp}
	>
		{#each strokes as stroke}
			{#if erasing}
				<path
					d={pointsToPath(stroke.points)}
					fill="none"
					stroke={HIGHLIGHT_COLORS[stroke.color]}
					stroke-width={strokeWidth}
					stroke-opacity="0.4"
					stroke-linecap="round"
					stroke-linejoin="round"
					class="pointer-events-none"
				/>
				<!-- svelte-ignore a11y_click_events_have_key_events -->
				<!-- svelte-ignore a11y_no_static_element_interactions -->
				<path
					d={pointsToPath(stroke.points)}
					fill="none"
					stroke="transparent"
					stroke-width={strokeWidth * 3}
					stroke-linecap="round"
					stroke-linejoin="round"
					class="pointer-events-auto cursor-pointer"
					onmouseenter={() => hoveredStrokeId = stroke.id}
					onmouseleave={() => hoveredStrokeId = null}
					onclick={(e) => handleStrokeClick(e, stroke.id)}
				/>
				{#if hoveredStrokeId === stroke.id}
					<path
						d={pointsToPath(stroke.points)}
						fill="none"
						stroke="#ef4444"
						stroke-width={strokeWidth}
						stroke-opacity="0.6"
						stroke-linecap="round"
						stroke-linejoin="round"
						stroke-dasharray="{strokeWidth * 2} {strokeWidth}"
						class="pointer-events-none"
					/>
				{/if}
			{:else}
				<path
					d={pointsToPath(stroke.points)}
					fill="none"
					stroke={HIGHLIGHT_COLORS[stroke.color]}
					stroke-width={strokeWidth}
					stroke-opacity="0.4"
					stroke-linecap="round"
					stroke-linejoin="round"
				/>
			{/if}
		{/each}

		{#if currentPoints.length >= 2}
			<path
				d={pointsToPath(currentPoints)}
				fill="none"
				stroke={HIGHLIGHT_COLORS[color]}
				stroke-width={strokeWidth}
				stroke-opacity="0.4"
				stroke-linecap="round"
				stroke-linejoin="round"
			/>
		{/if}
	</svg>
{/if}
