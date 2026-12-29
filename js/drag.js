// Module Drag And Reorder
// pekosoft.net/js/drag.js

function isModuleDragDisabled(container) {
  return container.classList.contains("module-maximized") || document.fullscreenElement === container;
}

function setupModuleDrag(container, header, id) {
  const interactiveSelector = "button, a, input, select, textarea, label";
  const touchHoldDelayMs = 260;
  const contactMoveCancelThreshold = 10;
  let isPointerDown = false;
  let isDragging = false;
  let isTouchPointer = false;
  let touchHoldReady = true;
  let holdTimerId = null;
  let startX = 0;
  let startY = 0;
  let currentX = 0;
  let currentY = 0;
  let pointerId = null;
  let touchId = null;
  let activeInputType = null;
  let moveHandler = null;
  let endHandler = null;
  let dragOffsetX = 0;
  let dragOffsetY = 0;
  let placeholder = null;
  let dragFrameId = null;
  let pendingTargetKey = null;
  let twoColumnDragSlots = null;

  const isDragDisabled = () => isModuleDragDisabled(container);

  const updateHeaderCursor = () => {
    header.style.cursor = isDragDisabled() ? "default" : "move";
  };

  updateHeaderCursor();


  const getContainersInDomOrder = () => {
    return moduleIds
      .map((moduleId) => document.getElementById(moduleId + "-container"))
      .filter(Boolean)
      .sort((left, right) => {
        const position = left.compareDocumentPosition(right);
        return position & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
      });
  };

  const resetFloatingStyles = () => {
    container.style.left = "";
    container.style.top = "";
    container.style.width = "";
    container.style.maxWidth = "";
    container.style.flex = "";
    container.style.margin = "";
    container.style.order = "";
    container.style.transform = "";
    container.style.pointerEvents = "";
  };

  const isTwoColumnLayout = () => {
    return (document.documentElement.classList.contains("layout-two-columns") || document.body.classList.contains("layout-two-columns")) && window.innerWidth >= 800;
  };

  const updatePlaceholderLayoutClass = () => {
    if (!placeholder) return;
    placeholder.classList.remove("layout-full-row");
  };

  const ensurePlaceholder = () => {
    if (placeholder) return;

    const rect = container.getBoundingClientRect();
    twoColumnDragSlots = isTwoColumnLayout() ? getContainersInDomOrder()
      .filter((candidate) => {
        if (candidate.classList.contains("hidden")) return false;
        const candidateRect = candidate.getBoundingClientRect();
        return candidateRect.width > 0 && candidateRect.height > 0;
      })
      .map((candidate) => candidate.getBoundingClientRect())
      .sort((left, right) => {
        const yDelta = left.top - right.top;
        if (Math.abs(yDelta) > 8) return yDelta;
        return left.left - right.left;
      }) : null;

    placeholder = document.createElement("div");
    placeholder.className = "module-drag-placeholder";
    placeholder.style.height = `${rect.height}px`;

    container.parentNode?.insertBefore(placeholder, container);
    updatePlaceholderLayoutClass();

    dragOffsetX = startX - rect.left;
    dragOffsetY = startY - rect.top;
    container.style.width = `${rect.width}px`;
    if (isTwoColumnLayout()) {
      container.style.flex = "0 0 0px";
      container.style.maxWidth = "none";
      container.style.margin = "0";
      container.style.order = "9999";
    }
    container.style.left = `${rect.left}px`;
    container.style.top = `${rect.top}px`;
  };

  const clearHoldTimer = () => {
    if (holdTimerId !== null) {
      window.clearTimeout(holdTimerId);
      holdTimerId = null;
    }
  };

  const releasePointer = () => {
    if (typeof header.releasePointerCapture === "function" && pointerId !== null) {
      try {
        header.releasePointerCapture(pointerId);
      } catch (_) {
        // Ignore if capture was never acquired.
      }
    }
  };

  const beginDrag = () => {
    if (isDragging || isDragDisabled()) return;
    isDragging = true;
    ensurePlaceholder();
    container.classList.add("module-dragging");
    // Let elementFromPoint detect modules under the dragged container.
    container.style.pointerEvents = "none";
    document.body.classList.add("module-order-dragging");
    header.style.cursor = "move";
  };

  const removeDragListeners = () => {
    if (activeInputType === "pointer") {
      document.removeEventListener("pointermove", moveHandler, true);
      document.removeEventListener("pointerup", endHandler, true);
      document.removeEventListener("pointercancel", endHandler, true);
    } else if (activeInputType === "touch") {
      document.removeEventListener("touchmove", moveHandler, true);
      document.removeEventListener("touchend", endHandler, true);
      document.removeEventListener("touchcancel", endHandler, true);
    }
  };

  const clearDragState = () => {
    if (dragFrameId !== null) {
      window.cancelAnimationFrame(dragFrameId);
      dragFrameId = null;
    }

    if (placeholder) {
      placeholder.remove();
      placeholder = null;
    }

    resetFloatingStyles();
    pointerId = null;
    touchId = null;
    activeInputType = null;
    isTouchPointer = false;
    touchHoldReady = true;
    moveHandler = null;
    endHandler = null;
    pendingTargetKey = null;
    twoColumnDragSlots = null;
  };

  const applyPlaceholderTarget = (parent, targetNode) => {
    const targetKey = targetNode ? targetNode.id : "__END__";

    if (pendingTargetKey === targetKey) {
      return;
    }

    pendingTargetKey = targetKey;

    if (targetNode) {
      if (placeholder.nextElementSibling !== targetNode) {
        parent.insertBefore(placeholder, targetNode);
        updatePlaceholderLayoutClass();
      }
      return;
    }

    if (parent.lastElementChild !== placeholder) {
      parent.appendChild(placeholder);
      updatePlaceholderLayoutClass();
    }
  };

  const cancelPendingDragAttempt = () => {
    isPointerDown = false;
    clearHoldTimer();
    removeDragListeners();
    releasePointer();
    clearDragState();
  };

  const finishDrag = () => {
    isPointerDown = false;
    clearHoldTimer();
    removeDragListeners();
    releasePointer();

    if (isDragging) {
      const parent = container.parentNode;

      if (parent && placeholder) {
        parent.insertBefore(container, placeholder);
      }

      isDragging = false;
      container.classList.remove("module-dragging");
      document.body.classList.remove("module-order-dragging");
      updateHeaderCursor();
      resetFloatingStyles();
      commitModuleOrder(getCurrentModuleOrder());
    }

    clearDragState();
  };

  const movePlaceholder = () => {
    if (!placeholder) return;

    const parent = container.parentNode;
    const entries = getContainersInDomOrder()
      .filter((candidate) => {
        if (candidate === container) return false;
        if (candidate.classList.contains("hidden")) return false;
        const rect = candidate.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
      })
      .map((candidate) => ({ candidate, rect: candidate.getBoundingClientRect() }));

    if (!parent || !entries.length) return;

    const draggedRect = container.getBoundingClientRect();
    const twoColumnLayout = isTwoColumnLayout();
    const targetX = twoColumnLayout ? currentX : draggedRect.left + (draggedRect.width / 2);
    const targetY = twoColumnLayout ? currentY : draggedRect.top + (draggedRect.height / 2);

    if (twoColumnLayout) {
      const flowSlots = twoColumnDragSlots || entries
        .map((entry) => entry.rect)
        .concat(placeholder.getBoundingClientRect());

      const containingSlotIndex = flowSlots.findIndex((slot) => {
        return targetX >= slot.left
          && targetX <= slot.right
          && targetY >= slot.top
          && targetY <= slot.bottom;
      });

      const targetSlotIndex = containingSlotIndex >= 0 ? containingSlotIndex : flowSlots
        .map((slot, index) => {
          const centerX = slot.left + (slot.width / 2);
          const centerY = slot.top + (slot.height / 2);
          return { index, distance: Math.hypot(targetX - centerX, targetY - centerY) };
        })
        .sort((a, b) => a.distance - b.distance)[0]?.index;

      if (targetSlotIndex === undefined) {
        return;
      }

      const targetNode = entries[targetSlotIndex]?.candidate || null;
      applyPlaceholderTarget(parent, targetNode);
      return;
    }

    const overlapThreshold = 8;
    const overlapEntry = entries
      .map((entry) => {
        const overlapWidth = Math.min(draggedRect.right, entry.rect.right) - Math.max(draggedRect.left, entry.rect.left);
        const overlapHeight = Math.min(draggedRect.bottom, entry.rect.bottom) - Math.max(draggedRect.top, entry.rect.top);
        const overlapArea = Math.max(0, overlapWidth) * Math.max(0, overlapHeight);
        return { ...entry, overlapWidth, overlapHeight, overlapArea };
      })
      .filter((entry) => entry.overlapWidth >= overlapThreshold && entry.overlapHeight >= overlapThreshold)
      .sort((a, b) => b.overlapArea - a.overlapArea)[0] || null;

    const containingEntry = entries.find((entry) => {
      return targetX >= entry.rect.left
        && targetX <= entry.rect.right
        && targetY >= entry.rect.top
        && targetY <= entry.rect.bottom;
    }) || null;

    const nearestEntry = entries
      .map((entry) => {
        const cx = entry.rect.left + (entry.rect.width / 2);
        const cy = entry.rect.top + (entry.rect.height / 2);
        return { ...entry, distance: Math.hypot(targetX - cx, targetY - cy) };
      })
      .sort((a, b) => a.distance - b.distance)[0] || null;

    const targetEntry = overlapEntry || containingEntry || nearestEntry;

    if (targetEntry) {
      const rect = targetEntry.rect;
      let insertAfter = false;

      if (!twoColumnLayout) {
        insertAfter = targetY >= (rect.top + rect.height / 2);
      } else {
        const aboveRow = targetY < rect.top;
        const belowRow = targetY > rect.bottom;
        if (aboveRow) {
          insertAfter = false;
        } else if (belowRow) {
          insertAfter = true;
        } else {
          insertAfter = targetX >= (rect.left + rect.width / 2);
        }
      }

      const targetNode = insertAfter ? targetEntry.candidate.nextElementSibling : targetEntry.candidate;
      applyPlaceholderTarget(parent, targetNode || null);
      return;
    }

    const orderedByVisualPosition = entries
      .sort((a, b) => {
        const yDelta = a.rect.top - b.rect.top;
        if (Math.abs(yDelta) > 8) return yDelta;
        return a.rect.left - b.rect.left;
      });

    let insertBeforeCandidate = null;

    for (const entry of orderedByVisualPosition) {
      if (targetY < entry.rect.top) {
        insertBeforeCandidate = entry.candidate;
        break;
      }

      if (targetY <= entry.rect.bottom && targetX < (entry.rect.left + entry.rect.width / 2)) {
        insertBeforeCandidate = entry.candidate;
        break;
      }
    }

    if (insertBeforeCandidate) {
      applyPlaceholderTarget(parent, insertBeforeCandidate);
    } else {
      applyPlaceholderTarget(parent, null);
    }
  };

  const scheduleDragFrame = () => {
    if (!isDragging || dragFrameId !== null) return;
    dragFrameId = window.requestAnimationFrame(() => {
      dragFrameId = null;
      if (!isDragging) return;
      container.style.left = `${currentX - dragOffsetX}px`;
      container.style.top = `${currentY - dragOffsetY}px`;
      movePlaceholder();
    });
  };

  const startPointerDrag = (event) => {
    if (isDragDisabled()) return;
    if (event.pointerType === "touch") return;
    if (event.button !== 0) return;
    if (event.target.closest(interactiveSelector)) return;
    if (isPointerDown) return;

    isPointerDown = true;
    isDragging = false;
    isTouchPointer = event.pointerType === "touch";
    touchHoldReady = !isTouchPointer;
    activeInputType = "pointer";
    startX = event.clientX;
    startY = event.clientY;
    currentX = event.clientX;
    currentY = event.clientY;
    pointerId = event.pointerId;

    clearHoldTimer();

    if (typeof header.setPointerCapture === "function") {
      try {
        header.setPointerCapture(pointerId);
      } catch (_) {
        // Ignore capture failures; document listeners still handle the drag.
      }
    }

    if (isTouchPointer) {
      holdTimerId = window.setTimeout(() => {
        holdTimerId = null;
        touchHoldReady = true;
      }, touchHoldDelayMs);
    }

    moveHandler = (moveEvent) => {
      if (!isPointerDown || moveEvent.pointerId !== pointerId) return;

      currentX = moveEvent.clientX;
      currentY = moveEvent.clientY;

      if (!isDragging) {
        const dx = currentX - startX;
        const dy = currentY - startY;
        const movedDistance = Math.hypot(dx, dy);

        if (isTouchPointer && !touchHoldReady) {
          if (movedDistance >= contactMoveCancelThreshold) {
            cancelPendingDragAttempt();
          }
          return;
        }

        if (movedDistance >= 8) {
          beginDrag();
        }
      }

      if (isDragging) {
        moveEvent.preventDefault();
        scheduleDragFrame();
      }
    };

    endHandler = (endEvent) => {
      if (!isPointerDown || endEvent.pointerId !== pointerId) return;
      finishDrag();
    };

    document.addEventListener("pointermove", moveHandler, true);
    document.addEventListener("pointerup", endHandler, true);
    document.addEventListener("pointercancel", endHandler, true);
  };

  const startTouchDrag = (event) => {
    if (isDragDisabled()) return;
    const touch = event.changedTouches?.[0];
    if (!touch) return;
    if (event.target.closest(interactiveSelector)) return;
    if (isPointerDown) return;

    isPointerDown = true;
    isDragging = false;
    isTouchPointer = true;
    touchHoldReady = false;
    activeInputType = "touch";
    startX = touch.clientX;
    startY = touch.clientY;
    currentX = touch.clientX;
    currentY = touch.clientY;
    touchId = touch.identifier;
    pointerId = null;

    clearHoldTimer();
    holdTimerId = window.setTimeout(() => {
      holdTimerId = null;
      touchHoldReady = true;
    }, touchHoldDelayMs);

    moveHandler = (moveEvent) => {
      if (!isPointerDown) return;

      const activeTouch = Array.from(moveEvent.touches || []).find((item) => item.identifier === touchId);
      if (!activeTouch) return;

      currentX = activeTouch.clientX;
      currentY = activeTouch.clientY;
      const dx = currentX - startX;
      const dy = currentY - startY;
      const movedDistance = Math.hypot(dx, dy);

      if (!isDragging) {
        if (!touchHoldReady) {
          if (movedDistance >= contactMoveCancelThreshold) {
            cancelPendingDragAttempt();
          }
          return;
        }

        if (!moveEvent.cancelable) {
          cancelPendingDragAttempt();
          return;
        }

        moveEvent.preventDefault();

        if (movedDistance >= 8) {
          beginDrag();
        }
      }

      if (isDragging) {
        if (moveEvent.cancelable) moveEvent.preventDefault();
        scheduleDragFrame();
      }
    };

    endHandler = (endEvent) => {
      const changed = Array.from(endEvent.changedTouches || []);
      if (!isPointerDown || !changed.some((item) => item.identifier === touchId)) return;
      finishDrag();
    };

    document.addEventListener("touchmove", moveHandler, { capture: true, passive: false });
    document.addEventListener("touchend", endHandler, true);
    document.addEventListener("touchcancel", endHandler, true);
  };

  const updateDragMode = () => {
    if (isDragDisabled() && isPointerDown) {
      // Entering a locked layout during a gesture must not commit a reorder.
      if (isDragging) {
        isDragging = false;
        container.classList.remove("module-dragging");
        document.body.classList.remove("module-order-dragging");
      }
      cancelPendingDragAttempt();
    }
    updateHeaderCursor();
  };

  const cursorObserver = new MutationObserver(updateDragMode);
  cursorObserver.observe(container, { attributes: true, attributeFilter: ["class"] });
  document.addEventListener("fullscreenchange", updateDragMode);

  header.addEventListener("pointerdown", startPointerDrag);
  header.addEventListener("touchstart", startTouchDrag, { passive: true });
}

function moveModuleOrderEntry(order, source, target, after) {
  if (source === target || !order.includes(source) || !order.includes(target)) return order;
  const next = order.filter((id) => id !== source);
  next.splice(next.indexOf(target) + Number(after), 0, source);
  return next;
}

function setupTocModuleDrag(group) {
  if (!group || group.children.length < 2) return;
  const scroll = group.closest(".toc-content");
  if (!scroll) return;

  const threshold = 8;
  const holdDelay = 260;
  const edgeScrollZone = 44;
  const suffix = "-toggle-toc-button";
  const gripSelector = "[data-module-grip]";
  const getId = (button) => button.id.slice(0, -suffix.length);
  const getButton = (target) => {
    const button = target.closest?.(`button[id$="${suffix}"]`);
    return button?.parentElement === group ? button : null;
  };
  const status = document.createElement("span");
  status.className = "module-order-status";
  status.setAttribute("role", "status");
  group.appendChild(status);

  let gesture = null;
  let suppressClickUntil = 0;
  let marker = null;
  let frame = 0;
  const rows = () => Array.from(group.children).filter((button) => button.id.endsWith(suffix));
  const canMove = (button) => {
    const module = document.getElementById(getId(button) + "-container");
    return module && !isLockedModule(module) && !isModuleDragDisabled(module);
  };

  function moveEntry(button, target, after) {
    const current = getCurrentModuleOrder();
    const order = moveModuleOrderEntry(current, getId(button), getId(target), after);
    if (order.every((id, index) => id === current[index])) return;
    const restoreFocus = document.activeElement === button;
    commitModuleOrder(order);
    if (restoreFocus) button.focus({ preventScroll: true });
    const position = rows().indexOf(button) + 1;
    status.textContent = `${button.getAttribute("aria-label")} moved to position ${position} of ${rows().length}.`;
  }

  function findTarget(x, y) {
    const groupRect = group.getBoundingClientRect();
    const scrollRect = scroll.getBoundingClientRect();
    const edgeTolerance = 16;
    if (x < groupRect.left || x > groupRect.right || y < Math.max(groupRect.top - edgeTolerance, scrollRect.top)
        || y > Math.min(groupRect.bottom + edgeTolerance, scrollRect.bottom)) return null;
    const buttons = rows();
    if (y < groupRect.top && buttons[0] !== gesture.button) return { button: buttons[0], after: false };
    if (y > groupRect.bottom && buttons.at(-1) !== gesture.button) return { button: buttons.at(-1), after: true };
    for (const button of buttons) {
      const rect = button.getBoundingClientRect();
      if (y >= rect.top && y <= rect.bottom) {
        if (button === gesture.button) return null;
        return { button, after: y > (rect.top + rect.bottom) / 2 };
      }
    }
    return null;
  }

  function showMarker(next) {
    if (marker?.button === next?.button && marker?.after === next?.after) return;
    marker?.button.removeAttribute("data-module-drop");
    marker = next;
    if (marker) marker.button.dataset.moduleDrop = marker.after ? "after" : "before";
  }

  function animateDrag() {
    if (!gesture?.active) return;
    if (!group.getClientRects().length) { finish(false); return; }
    const { x, y } = gesture;
    const rect = scroll.getBoundingClientRect();
    if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) {
      const topDepth = rect.top + edgeScrollZone - y;
      const bottomDepth = y - (rect.bottom - edgeScrollZone);
      if (topDepth > 0) scroll.scrollTop -= Math.ceil(topDepth / 4);
      else if (bottomDepth > 0) scroll.scrollTop += Math.ceil(bottomDepth / 4);
    }
    showMarker(findTarget(x, y));
    frame = window.requestAnimationFrame(animateDrag);
  }

  function finish(drop, x, y) {
    if (!gesture) return;
    const { button, active, listeners, pointerId } = gesture;
    const target = drop && active ? findTarget(x, y) : null;
    gesture = null;
    listeners.abort();
    if (pointerId !== null && button.hasPointerCapture?.(pointerId)) button.releasePointerCapture(pointerId);
    window.cancelAnimationFrame(frame);
    frame = 0;
    showMarker(null);
    button.classList.remove("toc-module-dragging");
    if (!active) return;
    suppressClickUntil = performance.now() + 450;
    if (target) moveEntry(button, target.button, target.after);
  }

  function move(event, point) {
    const distance = Math.hypot(point.clientX - gesture.startX, point.clientY - gesture.startY);
    if (!gesture.active) {
      if (distance < threshold) return;
      if (gesture.touch && (performance.now() - gesture.startedAt < holdDelay || !event.cancelable)) {
        finish(false);
        return;
      }
      gesture.active = true;
      if (gesture.pointerId !== null) {
        try { gesture.button.setPointerCapture(gesture.pointerId); } catch (_) { /* Document listeners still track it. */ }
      }
      gesture.button.classList.add("toc-module-dragging");
      frame = window.requestAnimationFrame(animateDrag);
    }
    if (event.cancelable) event.preventDefault();
    gesture.x = point.clientX;
    gesture.y = point.clientY;
    showMarker(findTarget(gesture.x, gesture.y));
  }

  function begin(button, point, touch) {
    const listeners = new AbortController();
    const options = { capture: true, signal: listeners.signal };
    const id = touch ? point.identifier : point.pointerId;
    gesture = {
      button, touch, listeners, pointerId: touch ? null : id, active: false, startedAt: performance.now(),
      startX: point.clientX, startY: point.clientY, x: point.clientX, y: point.clientY
    };
    if (touch) {
      document.addEventListener("touchmove", (event) => {
        if (event.touches.length !== 1) { finish(false); return; }
        const point = Array.from(event.touches).find((contact) => contact.identifier === id);
        if (point) move(event, point);
      }, { ...options, passive: false });
      const end = (event) => {
        const point = Array.from(event.changedTouches).find((contact) => contact.identifier === id);
        if (!point) return;
        if (gesture.active && event.cancelable) event.preventDefault();
        finish(event.type === "touchend", point.clientX, point.clientY);
      };
      document.addEventListener("touchend", end, { ...options, passive: false });
      document.addEventListener("touchcancel", end, options);
    } else {
      document.addEventListener("pointermove", (event) => {
        if (event.pointerId === id) move(event, event);
      }, options);
      const end = (event) => {
        if (event.pointerId === id) finish(event.type === "pointerup", event.clientX, event.clientY);
      };
      document.addEventListener("pointerup", end, options);
      document.addEventListener("pointercancel", end, options);
      button.addEventListener("lostpointercapture", (event) => {
        if (event.target === button) end(event);
      }, options);
    }
    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      if (gesture.active) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
      finish(false);
    }, options);
    window.addEventListener("blur", () => finish(false), options);
  }

  rows().forEach((button) => {
    button.setAttribute("aria-keyshortcuts", "Alt+ArrowUp Alt+ArrowDown");
    const grip = document.createElement("span");
    grip.className = "toc-module-grip";
    grip.dataset.moduleGrip = "";
    grip.setAttribute("aria-hidden", "true");
    grip.innerHTML = '<svg class="icons"><use href="/icons.svg#drag"></use></svg>';
    button.append(grip);
  });
  group.addEventListener("pointerdown", (event) => {
    const grip = event.target.closest?.(gripSelector);
    if (event.pointerType === "touch" && !grip) return;
    suppressClickUntil = 0;
    const button = getButton(event.target);
    if (!gesture && button && canMove(button) && event.button === 0 && event.isPrimary
        && !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey) {
      // Native focus can scroll a partly visible row between press and drag.
      event.preventDefault();
      if (event.pointerType !== "touch") button.focus({ preventScroll: true });
      begin(button, event, false);
    }
  });
  group.addEventListener("touchstart", (event) => {
    if (event.target.closest?.(gripSelector)) return;
    suppressClickUntil = 0;
    const button = getButton(event.target);
    if (!gesture && button && canMove(button) && event.touches.length === 1) {
      begin(button, event.changedTouches[0], true);
    }
  }, { passive: true });
  group.addEventListener("click", (event) => {
    if (event.detail === 0 || (!event.target.closest?.(gripSelector) && performance.now() >= suppressClickUntil)) return;
    suppressClickUntil = 0;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);
  group.addEventListener("keydown", (event) => {
    const button = getButton(event.target);
    if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || !button || !canMove(button)) return;
    const direction = event.key === "ArrowUp" ? -1 : event.key === "ArrowDown" ? 1 : 0;
    if (!direction) return;
    event.preventDefault();
    const buttons = rows();
    const target = buttons[buttons.indexOf(button) + direction];
    if (target) moveEntry(button, target, direction > 0);
  });
}

// END OF FILE
