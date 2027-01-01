import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight, X } from 'lucide-react';
import { saveTourPref } from '../utils/tourUtils';

const PAD = 6;
const GAP = 14;
const VIEWPORT_MARGIN = 14;

function buildStepsForRole(userRole) {
  const welcome = {
    id: 'welcome',
    label: 'Intro',
    title: 'Welcome to RestoOS',
    description:
      'A short, high-signal walkthrough covering the controls and workflows you’ll actually use every day.',
    bullets: [
      'Highlights real buttons right on your screen',
      'Use arrow keys (← / →) to step, or Esc to close',
    ],
    selector: null,
    isIntro: true,
  };

  const finalStep = {
    id: 'preference',
    label: 'Done',
    title: 'All set.',
    description:
      'Would you like this tour to keep opening whenever you visit RestoOS, or are you done viewing it?',
    note: 'Choose “Done” to hide it on startup — replay anytime from the ? icon or Ctrl + K.',
    selector: null,
    isFinal: true,
  };

  if (userRole === 'superadmin') {
    return [
      welcome,
      {
        id: 'nav-admin',
        label: 'Platform',
        title: 'All restaurants',
        description:
          'Manage every registered brand and branch outlet, inspect owners, toggle account status, and assign plans.',
        hint: 'Click Manage on any row to edit status or subscription.',
        selector: '[data-tour="nav-item-/admin"]',
        inSidebar: true,
      },
      {
        id: 'nav-plans',
        label: 'Platform',
        title: 'Subscription plans',
        description:
          'Create or update SaaS pricing tiers, accent colors, and included feature entitlements.',
        selector: '[data-tour="nav-item-/admin/plans"]',
        inSidebar: true,
      },
      {
        id: 'cmd',
        label: 'Shortcut',
        title: 'Quick jump',
        description:
          'Jump to any screen, toggle dark mode, or replay this tour without leaving the keyboard.',
        hint: 'Press Ctrl + K (or Cmd + K on Mac).',
        selector: '[data-tour="cmd-trigger"]',
      },
      {
        id: 'lang',
        label: 'Language',
        title: 'Product language',
        description:
          'Translate the entire platform into 100+ world languages right from the header with instant search.',
        hint: 'Saves automatically across refreshes.',
        selector: '[data-tour="lang-switcher"]',
      },
      finalStep,
    ];
  }

  if (userRole === 'kitchen' || userRole === 'staff') {
    return [
      welcome,
      {
        id: 'nav-kitchen',
        label: 'Kitchen',
        title: 'My orders (KDS)',
        description:
          'Track assigned tickets in real time, mark individual dishes ready, and move orders through prep.',
        hint: 'Drag cards across columns or tap the status button.',
        selector: '[data-tour="nav-item-/kitchen"]',
        inSidebar: true,
      },
      {
        id: 'lang',
        label: 'Language',
        title: 'Product language',
        description:
          'Translate the entire kitchen screen into your preferred language directly from the header.',
        hint: 'Supports Hindi, regional Indian, and 100+ global languages.',
        selector: '[data-tour="lang-switcher"]',
      },
      {
        id: 'notifications',
        label: 'Alerts',
        title: 'Live ticket alerts',
        description:
          'Instant notifications with a chime whenever a new order or reassignment hits your station.',
        selector: '[data-tour="notifications"]',
      },
      finalStep,
    ];
  }

  if (userRole === 'waiter') {
    return [
      welcome,
      {
        id: 'nav-tables',
        label: 'Service',
        title: 'Tables',
        description:
          'See live table occupancy, seat guests, manage reservations, and check active table bills.',
        hint: 'Tap any table card to open details or mark it cleaned.',
        selector: '[data-tour="nav-item-/tables"]',
        inSidebar: true,
      },
      {
        id: 'nav-orders',
        label: 'Service',
        title: 'My orders',
        description:
          'Follow every order linked to your assigned tables from confirmation to serving.',
        selector: '[data-tour="nav-item-/orders"]',
        inSidebar: true,
      },
      {
        id: 'lang',
        label: 'Language',
        title: 'Product language',
        description:
          'Translate the workspace into any language in the world from the header switcher.',
        hint: 'Saved automatically for your next shift.',
        selector: '[data-tour="lang-switcher"]',
      },
      {
        id: 'notifications',
        label: 'Alerts',
        title: 'Ready-to-serve alerts',
        description:
          'Get notified the moment the kitchen marks a ticket Ready so food arrives hot.',
        selector: '[data-tour="notifications"]',
      },
      finalStep,
    ];
  }

  // Owner & Manager — curated, zero-filler essential workflow tour
  return [
    welcome,
    {
      id: 'branch',
      label: 'Outlets',
      title: 'Switch outlets',
      description:
        'Move between HQ and branch locations from one place. Every order, menu, and report updates per outlet.',
      hint: 'Owners can also launch new branches right from this menu.',
      selector: '[data-tour="branch-switcher"]',
    },
    {
      id: 'cmd',
      label: 'Shortcut',
      title: 'Quick jump',
      description:
        'Jump straight to any screen, start a direct GST bill, open your QR menu, or switch theme in seconds.',
      hint: 'Press Ctrl + K anytime (Cmd + K on Mac).',
      selector: '[data-tour="cmd-trigger"]',
    },
    {
      id: 'lang',
      label: 'Language',
      title: 'Product language',
      description:
        'Translate the entire product — menus, orders, billing, and reports — into 100+ world languages.',
      hint: 'Search by English or native name; reset to English anytime.',
      selector: '[data-tour="lang-switcher"]',
    },
    {
      id: 'notifications',
      label: 'Alerts',
      title: 'Live alerts',
      description:
        'Real-time alerts with sound chimes for new QR orders, completed payments, and low-stock warnings.',
      hint: 'Click any notification to jump straight to that item.',
      selector: '[data-tour="notifications"]',
    },
    {
      id: 'nav-orders',
      label: 'Daily ops',
      title: 'Live orders',
      description:
        'Filter active orders by status, waiter, or chef; settle via Razorpay, cash, or split payment and share WhatsApp bills.',
      hint: 'The gold badge counts orders still in progress.',
      selector: '[data-tour="nav-item-/orders"]',
      inSidebar: true,
    },
    {
      id: 'nav-kitchen',
      label: 'Kitchen',
      title: 'Kitchen display (KDS)',
      description:
        'Live Kanban prep board with timers for New, Preparing, Ready, and Served tickets. Balance chefs from Kitchen Board.',
      hint: 'Drag tickets across columns or tap the status button.',
      selector: '[data-tour="nav-item-/kitchen"]',
      inSidebar: true,
    },
    {
      id: 'nav-menu',
      label: 'Catalog',
      title: 'Menu & recipes',
      description:
        'Manage dishes, specials, value combos, promo coupons, and ingredient recipes tied to inventory.',
      hint: 'Linked recipes auto-deduct raw stock whenever dishes sell.',
      selector: '[data-tour="nav-item-/menu"]',
      inSidebar: true,
    },
    {
      id: 'nav-tables',
      label: 'Floor',
      title: 'Tables & staff',
      description:
        'Track available, occupied, reserved, and cleaning tables. Manage team roles and table assignments under Staff.',
      selector: '[data-tour="nav-item-/tables"]',
      inSidebar: true,
    },
    {
      id: 'nav-invoices',
      label: 'Billing',
      title: 'Direct billing (POS)',
      description:
        'Fast counter checkout with category tabs, loyalty point redemption, Razorpay/cash/split payments, and GST invoices.',
      selector: '[data-tour="nav-item-/invoices"]',
      inSidebar: true,
    },
    {
      id: 'nav-insights',
      label: 'Growth',
      title: 'Reports, CRM & campaigns',
      description:
        'Order history, printable Z-Reports, revenue analytics, daily expenses (P&L), loyalty tiers, and SMS/WhatsApp campaigns.',
      hint: 'Filter by any date range and export CSV reports anytime.',
      selector: '[data-tour="nav-section-insights & growth"]',
      inSidebar: true,
    },
    {
      id: 'nav-settings',
      label: 'Setup',
      title: 'Settings & table QR',
      description:
        'Configure GST/FSSAI, white-label branding, loyalty rules, password security, branches, and downloadable HD QR codes.',
      selector: '[data-tour="nav-item-/settings"]',
      inSidebar: true,
    },
    {
      id: 'qr-menu',
      label: 'Guest view',
      title: 'Live QR menu',
      description:
        'Open the exact mobile menu your guests see after scanning the table QR — with combos, offers, and live tracking.',
      hint: 'Opens in a new tab without interrupting billing.',
      selector: '[data-tour="qr-menu-link"]',
      inSidebar: true,
    },
    finalStep,
  ];
}

function isElementVisible(el) {
  if (!el) return false;
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

export default function ProductTour({
  open,
  user,
  userRole,
  onClose,
  onComplete,
  onSetSidebarOpen,
}) {
  const maskId = useId().replace(/:/g, '');
  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState(null);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 680 : false
  );
  const [cardSize, setCardSize] = useState({ width: 332, height: 185 });
  const cardRef = useRef(null);

  const steps = useMemo(() => {
    if (!open) return [];
    return buildStepsForRole(userRole).filter((s) => {
      if (!s.selector) return true;
      const el = document.querySelector(s.selector);
      if (!el) return false;
      return s.inSidebar ? true : isElementVisible(el);
    });
  }, [open, userRole]);

  const currentStep = steps[stepIndex] || null;

  useEffect(() => {
    if (!open) return;
    const raf = requestAnimationFrame(() => setStepIndex(0));
    return () => cancelAnimationFrame(raf);
  }, [open]);

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth <= 680);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const measureTarget = useCallback(() => {
    if (!currentStep?.selector) {
      setTargetRect(null);
      return;
    }
    const el = document.querySelector(currentStep.selector);
    if (!el || !isElementVisible(el)) {
      setTargetRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    setTargetRect({
      top: r.top,
      left: r.left,
      right: r.right,
      bottom: r.bottom,
      width: r.width,
      height: r.height,
    });
  }, [currentStep]);

  useEffect(() => {
    if (!open || !currentStep) return;

    if (window.innerWidth <= 1024 && onSetSidebarOpen) {
      onSetSidebarOpen(Boolean(currentStep.inSidebar));
    }

    const scrollAndMeasure = () => {
      if (currentStep.selector) {
        const el = document.querySelector(currentStep.selector);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
        }
      }
      measureTarget();
    };

    const raf = requestAnimationFrame(scrollAndMeasure);
    const t1 = setTimeout(measureTarget, 240);
    const t2 = setTimeout(measureTarget, 420);
    window.addEventListener('resize', measureTarget);
    window.addEventListener('scroll', measureTarget, true);

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(t1);
      clearTimeout(t2);
      window.removeEventListener('resize', measureTarget);
      window.removeEventListener('scroll', measureTarget, true);
    };
  }, [open, currentStep, measureTarget, onSetSidebarOpen]);

  useEffect(() => {
    if (!open || !cardRef.current) return;
    const r = cardRef.current.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const raf = requestAnimationFrame(() =>
      setCardSize((prev) =>
        Math.abs(prev.width - r.width) > 2 || Math.abs(prev.height - r.height) > 2
          ? { width: r.width, height: r.height }
          : prev
      )
    );
    return () => cancelAnimationFrame(raf);
  }, [open, stepIndex, isMobile]);

  const goTo = useCallback(
    (nextIdx) => {
      setStepIndex(Math.max(0, Math.min(nextIdx, steps.length - 1)));
    },
    [steps.length]
  );

  const handleDismiss = useCallback(() => {
    if (window.innerWidth <= 1024 && onSetSidebarOpen) {
      onSetSidebarOpen(false);
    }
    onClose();
  }, [onClose, onSetSidebarOpen]);

  const handleFinishPreference = useCallback(
    (pref) => {
      saveTourPref(user, pref);
      if (window.innerWidth <= 1024 && onSetSidebarOpen) {
        onSetSidebarOpen(false);
      }
      if (onComplete) onComplete(pref);
      onClose();
    },
    [user, onClose, onComplete, onSetSidebarOpen]
  );

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleDismiss();
      } else if (e.key === 'ArrowRight' && stepIndex < steps.length - 1) {
        e.preventDefault();
        goTo(stepIndex + 1);
      } else if (e.key === 'ArrowLeft' && stepIndex > 0) {
        e.preventDefault();
        goTo(stepIndex - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, stepIndex, steps.length, goTo, handleDismiss]);

  const isCentered = !targetRect || currentStep?.isIntro || currentStep?.isFinal;
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 720;

  const spotX = targetRect ? Math.max(4, targetRect.left - PAD) : 0;
  const spotY = targetRect ? Math.max(4, targetRect.top - PAD) : 0;
  const spotW = targetRect ? Math.min(targetRect.width + PAD * 2, vw - spotX - 4) : 0;
  const spotH = targetRect ? Math.min(targetRect.height + PAD * 2, vh - spotY - 4) : 0;

  let cardStyle = {};
  if (!isCentered && !isMobile && targetRect) {
    const cw = Math.min(cardSize.width || 332, vw - VIEWPORT_MARGIN * 2);
    const ch = cardSize.height || 185;
    const spotRight = spotX + spotW;
    const spotBottom = spotY + spotH;
    const centerX = spotX + spotW / 2;
    const centerY = spotY + spotH / 2;

    let top;
    let left;

    if (currentStep.inSidebar && spotRight + GAP + cw <= vw - VIEWPORT_MARGIN) {
      left = spotRight + GAP;
      top = Math.max(VIEWPORT_MARGIN, Math.min(spotY - 6, vh - ch - VIEWPORT_MARGIN));
    } else if (spotBottom + GAP + ch <= vh - VIEWPORT_MARGIN) {
      top = spotBottom + GAP;
      left = Math.max(VIEWPORT_MARGIN, Math.min(centerX - cw / 2, vw - cw - VIEWPORT_MARGIN));
    } else if (spotY - GAP - ch >= VIEWPORT_MARGIN) {
      top = spotY - GAP - ch;
      left = Math.max(VIEWPORT_MARGIN, Math.min(centerX - cw / 2, vw - cw - VIEWPORT_MARGIN));
    } else if (spotX - GAP - cw >= VIEWPORT_MARGIN) {
      left = spotX - GAP - cw;
      top = Math.max(VIEWPORT_MARGIN, Math.min(centerY - ch / 2, vh - ch - VIEWPORT_MARGIN));
    } else {
      top = Math.max(VIEWPORT_MARGIN, Math.min(vh / 2 - ch / 2, vh - ch - VIEWPORT_MARGIN));
      left = Math.max(VIEWPORT_MARGIN, vw / 2 - cw / 2);
    }

    cardStyle = { top, left };
  }

  const counterText = `${String(stepIndex + 1).padStart(2, '0')} / ${String(steps.length).padStart(2, '0')}`;
  const progressPct = steps.length > 1 ? ((stepIndex + 1) / steps.length) * 100 : 100;
  const isFirst = stepIndex === 0;
  const isBeforeFinal = stepIndex === steps.length - 2;
  const featureCount = Math.max(1, steps.length - 2);
  const useCompactBar = steps.length > 10;

  return (
    <AnimatePresence>
      {open && currentStep && (
        <div className="tour-root" role="dialog" aria-modal="true" aria-label="Product tour">
          <motion.svg
            key="tour-scrim"
            className="tour-svg-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={handleDismiss}
          >
            <defs>
              <mask id={`tour-cut-${maskId}`}>
                <rect x="0" y="0" width="100%" height="100%" fill="white" />
                {!isCentered && targetRect && (
                  <motion.rect
                    initial={false}
                    animate={{ x: spotX, y: spotY, width: spotW, height: spotH }}
                    transition={{ type: 'spring', stiffness: 360, damping: 34 }}
                    rx="10"
                    ry="10"
                    fill="black"
                  />
                )}
              </mask>
            </defs>
            <rect
              x="0"
              y="0"
              width="100%"
              height="100%"
              fill="rgba(10, 20, 15, 0.42)"
              mask={`url(#tour-cut-${maskId})`}
            />
          </motion.svg>

          {!isCentered && targetRect && (
            <motion.div
              className="tour-focus-ring"
              initial={false}
              animate={{ top: spotY, left: spotX, width: spotW, height: spotH }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            />
          )}

          <motion.div
            ref={cardRef}
            className={`tour-min-card ${isCentered ? 'is-centered' : ''} ${isMobile && !isCentered ? 'is-mobile-dock' : ''}`}
            initial={
              isCentered
                ? { opacity: 0, scale: 0.96, x: '-50%', y: '-48%' }
                : { opacity: 0, y: 6, x: 0 }
            }
            animate={
              isCentered
                ? { opacity: 1, scale: 1, x: '-50%', y: '-50%', top: '50%', left: '50%' }
                : isMobile
                  ? { opacity: 1, scale: 1, x: 0, y: 0, top: 'auto', left: 12 }
                  : { opacity: 1, scale: 1, x: 0, y: 0, top: cardStyle.top, left: cardStyle.left }
            }
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="tour-min-top">
              <div className="tour-min-meta">
                <span className="tour-min-counter mono">{counterText}</span>
                {currentStep.label && (
                  <>
                    <span className="tour-min-sep">·</span>
                    <span className="tour-min-label">{currentStep.label}</span>
                  </>
                )}
              </div>
              <button
                type="button"
                className="tour-min-close"
                onClick={handleDismiss}
                aria-label="Close tour"
              >
                <X size={14} />
              </button>
            </div>

            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={currentStep.id}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.14 }}
                className="tour-min-content"
              >
                <h3 className={`tour-min-title ${isCentered ? 'is-center-title' : ''}`}>
                  {currentStep.title}
                </h3>
                <p className="tour-min-desc">{currentStep.description}</p>

                {currentStep.isIntro && (
                  <p className="tour-min-submeta tabular">
                    {featureCount} highlights · ~{Math.max(30, featureCount * 4)} sec
                  </p>
                )}

                {currentStep.bullets && (
                  <ul className="tour-min-list">
                    {currentStep.bullets.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                )}

                {currentStep.hint && (
                  <p className="tour-min-detail">{currentStep.hint}</p>
                )}

                {currentStep.note && (
                  <p className="tour-min-detail">{currentStep.note}</p>
                )}
              </motion.div>
            </AnimatePresence>

            {currentStep.isFinal ? (
              <div className="tour-min-final">
                <div className="tour-min-final-btns">
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => handleFinishPreference('done')}
                  >
                    Done, don’t show again
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => handleFinishPreference('always')}
                  >
                    Show every time
                  </button>
                </div>
              </div>
            ) : (
              <div className="tour-min-footer">
                {useCompactBar ? (
                  <div className="tour-min-bar" aria-label={`Progress ${Math.round(progressPct)}%`}>
                    <div className="tour-min-bar-fill" style={{ width: `${progressPct}%` }} />
                  </div>
                ) : (
                  <div className="tour-min-segments" role="tablist" aria-label="Tour progress">
                    {steps.map((s, idx) => (
                      <button
                        key={s.id}
                        type="button"
                        className={`tour-min-seg ${idx === stepIndex ? 'active' : ''} ${idx < stepIndex ? 'done' : ''}`}
                        onClick={() => goTo(idx)}
                        title={`${idx + 1}. ${s.title}`}
                        aria-label={`Step ${idx + 1}: ${s.title}`}
                        aria-selected={idx === stepIndex}
                        role="tab"
                      />
                    ))}
                  </div>
                )}

                <div className="tour-min-actions">
                  {isFirst ? (
                    <button type="button" className="tour-min-link" onClick={handleDismiss}>
                      Skip
                    </button>
                  ) : (
                    <button type="button" className="tour-min-link" onClick={() => goTo(stepIndex - 1)}>
                      Back
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => goTo(stepIndex + 1)}
                  >
                    {isFirst ? 'Start' : isBeforeFinal ? 'Finish' : 'Next'}
                    <ArrowRight size={13} />
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
