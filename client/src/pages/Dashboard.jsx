import { useEffect, useState, useMemo, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { opportunityAPI, historyAPI, profileAPI, gmailAPI, settingsAPI } from '../api';
import { useAuth } from '../context/AuthContext';
import { 
  Plus, ArrowRight, Clock, Sparkles, Trophy, Activity, CalendarDays, CheckCircle2, 
  TrendingUp, AlertCircle, Briefcase, GraduationCap, Target, FileText, Check, 
  ExternalLink, Zap, ChevronRight, X, Send, SlidersHorizontal, AlertTriangle, ShieldCheck,
  Trash2
} from 'lucide-react';
import toast from 'react-hot-toast';

const PIPELINE_STAGES = [
  { key: 'not_applied', label: 'Not Applied', color: 'var(--text-secondary)', bg: 'var(--card-subtle)', border: 'var(--border)' },
  { key: 'applied', label: 'Applied', color: 'var(--info)', bg: 'var(--info-bg)', border: 'var(--border)' },
  { key: 'oa', label: 'OA / Assessment', color: 'var(--warning)', bg: 'var(--warning-bg)', border: 'var(--border)' },
  { key: 'interview', label: 'Interview', color: '#EA580C', bg: 'rgba(234, 88, 12, 0.12)', border: 'rgba(234, 88, 12, 0.25)' },
  { key: 'hr', label: 'HR Round', color: 'var(--purple)', bg: 'var(--purple-bg)', border: 'var(--border)' },
  { key: 'offer', label: 'Offer', color: 'var(--success)', bg: 'var(--success-bg)', border: 'var(--border)' },
];

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();

  // Primary Data States
  const [stats, setStats] = useState(null);
  const [recentLogs, setRecentLogs] = useState([]);
  const [opportunities, setOpportunities] = useState([]);
  const [profile, setProfile] = useState(null);
  const [pendingGmailCount, setPendingGmailCount] = useState(0);
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);

  // UX Feature States
  const [focusMode, setFocusMode] = useState(false);
  const [showAiPanel, setShowAiPanel] = useState(false);
  const [aiQuery, setAiQuery] = useState('');
  const [aiAnswers, setAiAnswers] = useState([]);
  const [isAiAnswering, setIsAiAnswering] = useState(false);
  const aiInputRef = useRef(null);
  const aiFeedEndRef = useRef(null);

  // Close AI panel on Escape key & auto-focus input when opened
  useEffect(() => {
    if (!showAiPanel) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setShowAiPanel(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    const timer = setTimeout(() => {
      aiInputRef.current?.focus();
    }, 120);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      clearTimeout(timer);
    };
  }, [showAiPanel]);

  // ─── Fetch All Workspace Data ─────────────────────────────────────────────
  useEffect(() => {
    let isMounted = true;

    const loadDashboardData = async () => {
      try {
        const [statsRes, historyRes, oppsRes, profileRes, gmailRes, settingsRes] = await Promise.allSettled([
          opportunityAPI.stats(),
          historyAPI.list({ limit: 5 }),
          opportunityAPI.list(),
          profileAPI.get().catch(() => null),
          gmailAPI.getPending().catch(() => null),
          settingsAPI.get().catch(() => null),
        ]);

        if (!isMounted) return;

        if (statsRes.status === 'fulfilled') {
          setStats(statsRes.value.data);
        } else {
          console.warn('Stats error:', statsRes.reason);
        }

        if (historyRes.status === 'fulfilled') {
          setRecentLogs(historyRes.value.data?.logs || []);
        }

        if (oppsRes.status === 'fulfilled') {
          const rawOpps = oppsRes.value.data;
          const oppList = Array.isArray(rawOpps) ? rawOpps : (rawOpps?.opportunities || []);
          setOpportunities(oppList);
        }

        if (profileRes.status === 'fulfilled' && profileRes.value?.data) {
          setProfile(profileRes.value.data);
        }

        if (gmailRes.status === 'fulfilled' && gmailRes.value?.data) {
          const pData = gmailRes.value.data;
          const count = Array.isArray(pData) ? pData.length : (pData?.total || pData?.items?.length || 0);
          setPendingGmailCount(count);
        }

        if (settingsRes.status === 'fulfilled' && settingsRes.value?.data) {
          setSettings(settingsRes.value.data);
        }
      } catch (err) {
        if (isMounted) toast.error('Failed to load dashboard data');
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadDashboardData();
    return () => { isMounted = false; };
  }, []);

  // ─── Calculations from Real Data ──────────────────────────────────────────
  const now = new Date();
  const currentHour = now.getHours();
  const greeting = currentHour < 12 ? 'Good morning' : currentHour < 17 ? 'Good afternoon' : 'Good evening';
  const studentName = user?.name ? user.name.split(' ')[0] : 'Student';

  // Basic counts
  const total = stats?.total ?? opportunities.length ?? 0;
  const active = (stats?.applied ?? 0) + (stats?.inProgress ?? 0);
  const offers = stats?.offers ?? opportunities.filter(o => o.status === 'offer').length ?? 0;
  const rejected = stats?.rejected ?? opportunities.filter(o => o.status === 'rejected').length ?? 0;

  // New this month calculation
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const addedThisMonth = opportunities.filter(o => o.createdAt && new Date(o.createdAt) >= startOfMonth).length;

  // Response rate calculation: outcomes (oa, interview, hr, offer, rejected) / total applied
  const evaluatedCount = (stats?.byStatus?.oa || 0) + 
                         (stats?.byStatus?.interview || 0) + 
                         (stats?.byStatus?.hr || 0) + 
                         offers + rejected;
  const appliedBase = (stats?.byStatus?.applied || 0) + evaluatedCount;
  const responseRate = appliedBase > 0 ? Math.round((evaluatedCount / appliedBase) * 100) : null;

  // Profile completion calculation
  const profileCompletion = useMemo(() => {
    if (!profile) return 60;
    const checks = [
      profile.candidateName,
      profile.collegeEmail || profile.personalEmail,
      profile.phone,
      profile.branch,
      profile.passingYear,
      profile.cgpa,
      profile.tenthPercent,
      profile.twelfthPercent,
      profile.technicalSkills || profile.programmingLanguages,
      profile.resumeLink,
      profile.linkedinLink || profile.githubLink,
    ];
    const filled = checks.filter(Boolean).length;
    return Math.min(100, Math.round((filled / checks.length) * 100));
  }, [profile]);

  // User skills set for matching
  const userSkills = useMemo(() => {
    if (!profile) return [];
    const raw = [
      profile.technicalSkills,
      profile.programmingLanguages,
      profile.frameworks,
      profile.tools,
    ].filter(Boolean).join(', ');
    return raw
      .split(/[,;\n/]+/)
      .map(s => s.trim().toLowerCase())
      .filter(s => s.length > 1);
  }, [profile]);

  // ─── Dynamic "Your Next Moves" Generation ─────────────────────────────────
  const nextMoves = useMemo(() => {
    const moves = [];

    // 1. Critical Deadline (< 72 hours)
    const upcomingDeadlines = opportunities
      .filter(o => o.deadline && new Date(o.deadline) >= now && o.status !== 'offer' && o.status !== 'rejected')
      .sort((a, b) => new Date(a.deadline) - new Date(b.deadline));

    if (upcomingDeadlines.length > 0) {
      const topDeadline = upcomingDeadlines[0];
      const hoursLeft = Math.round((new Date(topDeadline.deadline) - now) / (1000 * 60 * 60));
      const urgency = hoursLeft <= 24 ? 'Deadline: Today / Tomorrow' : `Deadline: In ${Math.ceil(hoursLeft / 24)} days`;
      moves.push({
        id: `deadline-${topDeadline._id}`,
        priority: 'urgent',
        badge: '🔴 DEADLINE',
        color: 'var(--danger)',
        bg: 'var(--danger-bg)',
        border: 'rgba(239, 68, 68, 0.25)',
        title: topDeadline.company,
        subtitle: topDeadline.role || 'Placement Drive',
        detail: urgency,
        actionLabel: 'View Opportunity',
        onClick: () => navigate(`/opportunities/${topDeadline._id}`),
      });
    }

    // 2. Upcoming Assessment / Interview
    const testOrInterview = opportunities.find(o => 
      (o.status === 'interview' || o.status === 'hr' || o.status === 'oa' || o.testDate || o.interviewDate) &&
      o.status !== 'offer' && o.status !== 'rejected'
    );
    if (testOrInterview) {
      const isInterview = testOrInterview.status === 'interview' || testOrInterview.status === 'hr';
      moves.push({
        id: `prep-${testOrInterview._id}`,
        priority: 'high',
        badge: isInterview ? '🔵 PREPARE' : '🟠 ASSESSMENT',
        color: isInterview ? 'var(--info)' : 'var(--warning)',
        bg: isInterview ? 'var(--info-bg)' : 'var(--warning-bg)',
        border: isInterview ? 'rgba(37, 99, 235, 0.25)' : 'rgba(245, 158, 11, 0.25)',
        title: testOrInterview.company,
        subtitle: testOrInterview.role || 'Round in Progress',
        detail: isInterview ? 'Interview round scheduled or expected' : 'Online Assessment scheduled',
        actionLabel: isInterview ? 'Prepare for Interview' : 'View Test Details',
        onClick: () => navigate(`/opportunities/${testOrInterview._id}`),
      });
    }

    // 3. Stale Application Follow-up (> 7 days since applied)
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const staleApp = opportunities.find(o => 
      o.status === 'applied' && 
      new Date(o.updatedAt || o.createdAt) < sevenDaysAgo
    );
    if (staleApp) {
      const daysAgo = Math.floor((now - new Date(staleApp.updatedAt || staleApp.createdAt)) / (1000 * 60 * 60 * 24));
      moves.push({
        id: `followup-${staleApp._id}`,
        priority: 'medium',
        badge: '🟠 FOLLOW UP',
        color: '#EA580C',
        bg: 'rgba(234, 88, 12, 0.12)',
        border: 'rgba(234, 88, 12, 0.25)',
        title: staleApp.company,
        subtitle: staleApp.role || 'Application Submitted',
        detail: `No status update since ${daysAgo} days ago`,
        actionLabel: 'Follow Up',
        onClick: () => navigate(`/opportunities/${staleApp._id}`),
      });
    }

    // 4. Pending Review Queue or Profile Completeness
    if (pendingGmailCount > 0) {
      moves.push({
        id: 'gmail-pending',
        priority: 'high',
        badge: '✉️ INCOMING',
        color: 'var(--primary-brand-text)',
        bg: 'var(--primary-brand-light)',
        border: 'rgba(13, 148, 136, 0.25)',
        title: 'Pending Gmail Reviews',
        subtitle: `${pendingGmailCount} opportunities imported`,
        detail: 'New job notifications extracted from college TPO emails',
        actionLabel: 'Review Emails',
        onClick: () => navigate('/opportunities'),
      });
    } else if (profileCompletion < 100) {
      moves.push({
        id: 'complete-profile',
        priority: 'normal',
        badge: '🟢 COMPLETE',
        color: 'var(--success)',
        bg: 'var(--success-bg)',
        border: 'rgba(22, 163, 74, 0.25)',
        title: 'Complete Profile Vault',
        subtitle: `Profile is ${profileCompletion}% ready`,
        detail: 'Fill missing fields to power 1-click Chrome Extension autofill',
        actionLabel: 'Complete Profile',
        onClick: () => navigate('/profile'),
      });
    }

    // Fallback if user has no pending moves: add opportunity reminder
    if (moves.length === 0) {
      moves.push({
        id: 'track-first',
        priority: 'normal',
        badge: '✦ GET STARTED',
        color: 'var(--info)',
        bg: 'var(--info-bg)',
        border: 'rgba(37, 99, 235, 0.25)',
        title: 'Track a New Application',
        subtitle: 'Keep your placement pipeline active',
        detail: 'Add applications to track deadlines, test dates, and interviews',
        actionLabel: 'Add Opportunity',
        onClick: () => navigate('/opportunities/new'),
      });
    }

    return moves.slice(0, 4);
  }, [opportunities, pendingGmailCount, profileCompletion, now, navigate]);

  // ─── Upcoming Deadlines Grouped Chronologically ───────────────────────────
  const upcomingDeadlinesGrouped = useMemo(() => {
    const list = opportunities
      .filter(o => o.deadline && new Date(o.deadline) >= new Date(now.getFullYear(), now.getMonth(), now.getDate()))
      .sort((a, b) => new Date(a.deadline) - new Date(b.deadline))
      .slice(0, 6);

    const groups = { today: [], tomorrow: [], later: [] };
    const todayStr = now.toDateString();
    const tomorrow = new Date();
    tomorrow.setDate(now.getDate() + 1);
    const tomorrowStr = tomorrow.toDateString();

    list.forEach(opp => {
      const oppDate = new Date(opp.deadline);
      const oppDateStr = oppDate.toDateString();
      if (oppDateStr === todayStr) {
        groups.today.push(opp);
      } else if (oppDateStr === tomorrowStr) {
        groups.tomorrow.push(opp);
      } else {
        const formattedDate = oppDate.toLocaleDateString('en-US', { month: 'short', day: '2-digit' }).toUpperCase();
        const existing = groups.later.find(g => g.dateLabel === formattedDate);
        if (existing) {
          existing.items.push(opp);
        } else {
          groups.later.push({ dateLabel: formattedDate, items: [opp] });
        }
      }
    });

    return groups;
  }, [opportunities, now]);

  // ─── Application Momentum: Last 4 Weeks Data ──────────────────────────────
  const momentumWeeks = useMemo(() => {
    const weeks = [
      { label: 'Week 1', count: 0, daysAgoStart: 28, daysAgoEnd: 21 },
      { label: 'Week 2', count: 0, daysAgoStart: 21, daysAgoEnd: 14 },
      { label: 'Week 3', count: 0, daysAgoStart: 14, daysAgoEnd: 7 },
      { label: 'Week 4', count: 0, daysAgoStart: 7, daysAgoEnd: 0 },
    ];

    opportunities.forEach(opp => {
      if (!opp.createdAt) return;
      const created = new Date(opp.createdAt);
      const diffDays = (now - created) / (1000 * 60 * 60 * 24);
      if (diffDays >= 0 && diffDays <= 28) {
        if (diffDays > 21) weeks[0].count++;
        else if (diffDays > 14) weeks[1].count++;
        else if (diffDays > 7) weeks[2].count++;
        else weeks[3].count++;
      }
    });

    return weeks;
  }, [opportunities, now]);

  // ─── Opportunity Matches ("Opportunities Worth a Look") ───────────────────
  const opportunityMatches = useMemo(() => {
    const activeOpps = opportunities.filter(o => o.status !== 'rejected');
    if (activeOpps.length === 0) return [];

    const scored = activeOpps.map(opp => {
      let matchScore = 70; // baseline
      const textToSearch = [
        opp.company,
        opp.role,
        opp.description,
        opp.employmentType,
        JSON.stringify(opp.customFields || []),
        JSON.stringify(opp.eligibility || {}),
      ].join(' ').toLowerCase();

      const matchedSkills = [];
      userSkills.forEach(skill => {
        if (textToSearch.includes(skill)) {
          matchedSkills.push(skill);
          matchScore += 5;
        }
      });

      // Branch match boost
      if (profile?.branch && textToSearch.includes(profile.branch.toLowerCase())) {
        matchScore += 8;
      }

      matchScore = Math.min(96, Math.max(68, matchScore));

      return {
        ...opp,
        matchScore,
        matchedTags: matchedSkills.slice(0, 4),
      };
    });

    return scored.sort((a, b) => b.matchScore - a.matchScore).slice(0, 3);
  }, [opportunities, userSkills, profile]);

  // ─── OppTrack Intelligence Summary Insights ───────────────────────────────
  const aiInsights = useMemo(() => {
    // 1. Application Pattern
    const internshipCount = opportunities.filter(o => (o.employmentType || '').includes('intern')).length;
    const placementCount = opportunities.length - internshipCount;
    let patternText = 'Your pipeline is just starting. Add your target campus companies to discover pattern trends.';
    if (opportunities.length > 0) {
      if (internshipCount > placementCount) {
        patternText = `Your strongest focus is in internships (${Math.round((internshipCount / opportunities.length) * 100)}% of tracked roles). Keep an eye on PPO conversion timelines.`;
      } else {
        patternText = `Your active focus is primarily full-time placements (${Math.round((placementCount / opportunities.length) * 100)}% of pipeline). Standardize your core DSA and system design prep.`;
      }
    }

    // 2. Deadline Timeline
    const dueNext7Days = opportunities.filter(o => {
      if (!o.deadline) return false;
      const d = new Date(o.deadline);
      const diff = (d - now) / (1000 * 60 * 60 * 24);
      return diff >= 0 && diff <= 7;
    }).length;
    const deadlineText = dueNext7Days > 0
      ? `${dueNext7Days} opportunity deadline${dueNext7Days > 1 ? 's close' : ' closes'} within the next 7 days. Verify registration links and submission timestamps early.`
      : 'You have zero urgent deadlines closing in the next 7 days. Good window to research upcoming campus recruitment drives.';

    // 3. Profile Vault Readiness
    const profileText = profileCompletion < 90
      ? `Profile Vault is ${profileCompletion}% complete. Adding your GitHub, portfolio, and key coursework will maximize Chrome Extension autofill speed.`
      : `Profile Vault is ${profileCompletion}% complete with verified academic data. Ready for 1-click autofill across campus placement portals.`;

    return {
      pattern: patternText,
      deadlines: deadlineText,
      profile: profileText,
    };
  }, [opportunities, profileCompletion, now]);

  // ─── AI Ask Command Answers (RAG on Real OppTrack Data) ───────────────────
  const handleAskOppTrack = (queryText) => {
    if (!queryText || !queryText.trim() || isAiAnswering) return;
    const cleanText = queryText.trim();
    const q = cleanText.toLowerCase();
    setIsAiAnswering(true);
    setAiQuery(''); // Clear input so user can easily ask subsequent questions

    setTimeout(() => {
      let answer = '';

      // Check if user asked about a specific company in their tracked list
      const matchedCompany = opportunities.find(o => 
        o.company && q.includes(o.company.toLowerCase().trim())
      );

      if (matchedCompany) {
        const opp = matchedCompany;
        const stage = PIPELINE_STAGES.find(s => s.key === opp.status)?.label || opp.status;
        const parts = [
          `Company: ${opp.company}`,
          `Role: ${opp.role || 'Not specified'}`,
          `Status: ${stage.toUpperCase()}`,
        ];
        if (opp.deadline) {
          parts.push(`Application Deadline: ${new Date(opp.deadline).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' })}`);
        }
        if (opp.testDate) {
          parts.push(`Assessment Date: ${new Date(opp.testDate).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}`);
        }
        if (opp.interviewDate) {
          parts.push(`Interview Date: ${new Date(opp.interviewDate).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}`);
        }
        if (opp.salary || opp.ctc) {
          parts.push(`Package / CTC: ${opp.salary || opp.ctc}`);
        }
        if (opp.location) {
          parts.push(`Location: ${opp.location}`);
        }
        if (opp.portalUrl) {
          parts.push(`Portal Link: ${opp.portalUrl}`);
        }
        if (opp.notes) {
          parts.push(`Notes: ${opp.notes.slice(0, 150)}${opp.notes.length > 150 ? '...' : ''}`);
        }
        answer = `Details for ${opp.company}:\n\n` + parts.join('\n');
      } else if (q.includes('focus') || q.includes('today') || q.includes('priority') || q.includes('action')) {
        const topMoves = nextMoves.map((m, i) => `${i + 1}. [${m.badge}] ${m.title} (${m.subtitle}) — ${m.detail}`).join('\n\n');
        answer = `Here is your high-priority focus agenda for today based on active records:\n\n${topMoves || 'No urgent items today! Use this time to research target companies or prepare DSA topics.'}`;
      } else if (q.includes('interview') || q.includes('round') || q.includes('hr')) {
        const interviews = opportunities.filter(o => 
          (o.status === 'interview' || o.status === 'hr' || o.interviewDate) &&
          o.status !== 'offer' && o.status !== 'rejected'
        );
        if (interviews.length > 0) {
          answer = `You have ${interviews.length} active interview pipeline${interviews.length > 1 ? 's' : ''}:\n\n` +
            interviews.map(o => {
              const dateInfo = o.interviewDate 
                ? ` (Scheduled: ${new Date(o.interviewDate).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })})`
                : ' (Awaiting round schedule)';
              return `• ${o.company} — ${o.role || 'Placement Drive'}${dateInfo}`;
            }).join('\n') +
            `\n\nTip: Review company-specific interview archives and core fundamentals.`;
        } else {
          answer = 'No interviews currently in progress or scheduled. Keep applying and clearing assessments to unlock interview rounds!';
        }
      } else if (q.includes('assessment') || q.includes('oa') || q.includes('test') || q.includes('exam')) {
        const assessments = opportunities.filter(o => 
          (o.status === 'oa' || o.testDate) &&
          o.status !== 'offer' && o.status !== 'rejected'
        );
        if (assessments.length > 0) {
          answer = `Upcoming Online Assessments / Tests (${assessments.length}):\n\n` +
            assessments.map(o => {
              const testTime = o.testDate 
                ? ` — Date: ${new Date(o.testDate).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}`
                : ' — OA in progress / link awaited';
              return `• ${o.company} (${o.role || 'Candidate'})${testTime}`;
            }).join('\n');
        } else {
          answer = 'You have zero pending online assessments at this time.';
        }
      } else if (q.includes('offer') || q.includes('package') || q.includes('ctc') || q.includes('selected') || q.includes('placed')) {
        const offerList = opportunities.filter(o => o.status === 'offer');
        if (offerList.length > 0) {
          answer = `🎉 Offers Secured (${offerList.length}):\n\n` +
            offerList.map(o => `• ${o.company} — ${o.role || 'Role'} ${o.salary || o.ctc ? `(CTC: ${o.salary || o.ctc})` : ''}`).join('\n') +
            `\n\nCongratulations! Make sure to verify acceptance deadlines and background check requirements.`;
        } else {
          answer = `No offers secured yet. You have ${active} active opportunities in progress across assessments and interviews. Keep pushing forward!`;
        }
      } else if (q.includes('reject')) {
        const rejectedList = opportunities.filter(o => o.status === 'rejected');
        answer = `Rejection Overview:\n` +
          `• Total Rejected: ${rejectedList.length}\n` +
          `• Rejection Rate: ${stats?.rejectionRate || 0}%\n\n` +
          (rejectedList.length > 0 ? `Past rejections: ${rejectedList.slice(0, 4).map(o => o.company).join(', ')}${rejectedList.length > 4 ? '...' : ''}\n\n` : '') +
          `Tip: Rejections are standard in campus placements. Focus on feedback and keep momentum high.`;
      } else if (q.includes('follow') || q.includes('waiting') || q.includes('update')) {
        const followUps = opportunities.filter(o => o.status === 'applied');
        if (followUps.length > 0) {
          answer = `You have ${followUps.length} applications in "Applied" status waiting for updates:\n\n` +
            followUps.slice(0, 5).map(o => `• ${o.company} (${o.role || 'Drive'}) — Applied`).join('\n') +
            `\n\nTip: You can use the "Merge Follow-up Email" feature to update rounds automatically.`;
        } else {
          answer = 'All your applications have had recent updates or are already in evaluation stages!';
        }
      } else if (q.includes('match') || q.includes('fit') || q.includes('recommend')) {
        if (opportunityMatches.length > 0) {
          answer = `Top opportunities matching your Profile Vault skills (${userSkills.slice(0, 4).join(', ') || 'General'}):\n\n` +
            opportunityMatches.map(m => `• ${m.company} — ${m.role} (${m.matchScore}% Match)`).join('\n') +
            `\n\nBased on your academic profile and stored technical skill keywords.`;
        } else {
          answer = 'Add more applications or update your Profile Vault skills to see match scores computed.';
        }
      } else if (q.includes('deadline') || q.includes('due') || q.includes('closing') || q.includes('last date')) {
        const dList = opportunities
          .filter(o => o.deadline && new Date(o.deadline) >= now && o.status !== 'offer' && o.status !== 'rejected')
          .sort((a, b) => new Date(a.deadline) - new Date(b.deadline))
          .slice(0, 6);
        if (dList.length > 0) {
          answer = `Your upcoming application deadlines:\n\n` +
            dList.map(o => `• ${o.company} (${o.role || 'Role'}) — ${new Date(o.deadline).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}`).join('\n');
        } else {
          answer = 'You have zero upcoming deadlines closing soon. You are completely caught up!';
        }
      } else if (q.includes('profile') || q.includes('vault') || q.includes('resume')) {
        const missing = [];
        if (!profile?.candidateName) missing.push('Candidate Name');
        if (!profile?.phone) missing.push('Phone Number');
        if (!profile?.collegeEmail && !profile?.personalEmail) missing.push('Email');
        if (!profile?.branch) missing.push('Branch / Degree');
        if (!profile?.cgpa) missing.push('CGPA');
        if (!profile?.tenthPercent) missing.push('10th Percentage');
        if (!profile?.twelfthPercent) missing.push('12th Percentage');
        if (!profile?.technicalSkills && !profile?.programmingLanguages) missing.push('Technical Skills');
        if (!profile?.resumeLink) missing.push('Resume Link');
        if (!profile?.linkedinLink) missing.push('LinkedIn URL');
        if (!profile?.githubLink) missing.push('GitHub URL');

        answer = `Profile Vault Status:\n` +
          `• Completion Score: ${profileCompletion}%\n` +
          `• Candidate: ${profile?.candidateName || studentName}\n` +
          `• Branch / CGPA: ${profile?.branch || 'N/A'} | ${profile?.cgpa ? `${profile.cgpa} CGPA` : 'N/A'}\n\n` +
          (missing.length > 0 
            ? `Missing items to reach 100% autofill readiness:\n${missing.map(m => `• ${m}`).join('\n')}\n\nGo to the Profile page to fill them in!`
            : `🎉 Your Profile Vault is 100% complete and ready for instant Chrome Extension autofill!`);
      } else if (q.includes('pipeline') || q.includes('stat') || q.includes('progress') || q.includes('summary')) {
        answer = `Pipeline Breakdown:\n` +
          `• Total Applications: ${total}\n` +
          `• Active / In Progress: ${active}\n` +
          `• Assessment / Tests: ${stats?.byStatus?.oa || 0}\n` +
          `• Interviews: ${(stats?.byStatus?.interview || 0) + (stats?.byStatus?.hr || 0)}\n` +
          `• Offers: ${offers}\n` +
          `• Rejection Rate: ${stats?.rejectionRate || 0}%\n\n` +
          `Your response rate is ${responseRate !== null ? responseRate + '%' : 'calculating as more outcomes arrive'}.`;
      } else {
        answer = `OppTrack Workspace Summary for ${studentName}:\n\n` +
          `• Tracked Opportunities: ${total} (${active} active)\n` +
          `• Upcoming Deadlines: ${opportunities.filter(o => o.deadline && new Date(o.deadline) >= now).length}\n` +
          `• Profile Vault: ${profileCompletion}% Complete\n\n` +
          `Try asking:\n` +
          `• "What should I focus on today?"\n` +
          `• "Show my upcoming deadlines"\n` +
          `• "Do I have any interviews scheduled?"\n` +
          `• Or ask about any company by name (e.g., "${opportunities[0]?.company || 'Google'}")`;
      }

      setAiAnswers(prev => [{ query: cleanText, answer, time: new Date() }, ...prev]);
      setIsAiAnswering(false);
    }, 280);
  };

  // ─── Loading Screen ───────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="loading-center" style={{ minHeight: '65vh', flexDirection: 'column', gap: 14 }}>
        <div className="spinner" />
        <span style={{ color: '#64748B', fontSize: 13, fontWeight: 500 }}>
          Loading your Opportunity Command Center…
        </span>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 1280, margin: '0 auto', paddingBottom: 60 }}>
      {/* ─── 1. VESSA HERO & COMMAND CENTER ──────────────────────────────────── */}
      <div
        className="vessa-card"
        style={{
          padding: '24px 28px',
          marginBottom: 24,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 20,
          background: 'linear-gradient(135deg, var(--card) 0%, var(--card-subtle) 100%)',
        }}
      >
        <div style={{ maxWidth: 640 }}>
          {/* Live Date Pill */}
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              background: 'var(--surface)',
              border: '1px solid var(--border)',
              padding: '4px 12px',
              borderRadius: 'var(--radius-pill)',
              fontSize: 12,
              fontWeight: 600,
              color: 'var(--text-secondary)',
              marginBottom: 12,
              boxShadow: 'var(--shadow-sm)',
            }}
          >
            <span style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--success)', display: 'inline-block' }} />
            {now.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })} • {now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
          </div>

          <h1 style={{ fontSize: 28, fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 6px 0', letterSpacing: '-0.025em', lineHeight: 1.2 }}>
            Welcome back, {studentName}!
          </h1>
          <p style={{ margin: 0, fontSize: 14, color: 'var(--text-secondary)', fontWeight: 500, lineHeight: 1.5 }}>
            Here's what's moving in your placement pipeline today — <strong style={{ color: 'var(--text-primary)' }}>{nextMoves.length} priority action{nextMoves.length === 1 ? '' : 's'}</strong> and <strong style={{ color: 'var(--text-primary)' }}>{active} active opportunities</strong> in progress.
          </p>

          {/* Quick Action Buttons */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 16, flexWrap: 'wrap' }}>
            <Link to="/opportunities/new" className="vessa-btn-primary">
              <Plus size={15} strokeWidth={2.4} /> Add Opportunity
            </Link>
            <button
              type="button"
              onClick={() => setShowAiPanel(true)}
              style={{
                background: 'var(--surface)',
                color: 'var(--text-primary)',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius-pill)',
                padding: '8px 16px',
                fontSize: 13,
                fontWeight: 600,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                boxShadow: 'var(--shadow-sm)',
                transition: 'all var(--motion-fast) var(--ease-standard)',
              }}
            >
              <Sparkles size={14} color="var(--vessa-plum)" /> ✦ Ask OppTrack AI
            </button>
            <button
              type="button"
              onClick={() => setFocusMode(!focusMode)}
              style={{
                background: focusMode ? 'var(--vessa-plum)' : 'var(--surface)',
                color: focusMode ? '#FFFFFF' : 'var(--text-secondary)',
                border: `1px solid ${focusMode ? 'var(--vessa-plum)' : 'var(--border)'}`,
                padding: '8px 14px',
                borderRadius: 'var(--radius-pill)',
                fontSize: 12.5,
                fontWeight: 600,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                transition: 'all var(--motion-fast) var(--ease-standard)',
              }}
            >
              <SlidersHorizontal size={13} />
              {focusMode ? 'Exit Focus' : 'Focus Mode'}
            </button>
          </div>
        </div>

        {/* Intelligence Pill Widget */}
        <div
          style={{
            background: 'var(--surface)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius)',
            padding: '16px 20px',
            maxWidth: 320,
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
            <div style={{ width: 22, height: 22, borderRadius: 6, background: 'var(--card-subtle)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Sparkles size={13} color="var(--vessa-plum)" />
            </div>
            <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--vessa-plum)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Pipeline Pulse
            </span>
          </div>
          <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.45, fontWeight: 500 }}>
            {pendingGmailCount > 0
              ? `${pendingGmailCount} opportunities detected in your Gmail inbox waiting to be converted.`
              : aiInsights.deadlines}
          </div>
        </div>
      </div>

      {/* ─── 2. VESSA QUICK STATS (4 METRIC CARDS) ─────────────────────────── */}
      {!focusMode && (
        <section className="stagger-entrance" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 18, marginBottom: 26 }}>
          {/* Card 1: Total Tracked */}
          <div className="vessa-card" style={{ padding: '20px 22px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-secondary)' }}>
                Total Opportunities
              </span>
              <div style={{ width: 34, height: 34, borderRadius: 'var(--radius-squircle)', background: 'var(--card-subtle)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--vessa-plum)' }}>
                <Briefcase size={17} />
              </div>
            </div>
            <div style={{ fontSize: 32, fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1, letterSpacing: '-0.03em', marginBottom: 8, fontVariantNumeric: 'tabular-nums' }}>
              {total}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: 'var(--text-muted)' }}>
              <span style={{ color: 'var(--success)', fontWeight: 600, background: 'var(--success-bg)', padding: '2px 8px', borderRadius: 'var(--radius-pill)' }}>
                +{addedThisMonth} this month
              </span>
              <span>Across pipeline</span>
            </div>
          </div>

          {/* Card 2: Active Applications */}
          <div className="vessa-card" style={{ padding: '20px 22px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-secondary)' }}>
                Active in Progress
              </span>
              <div style={{ width: 34, height: 34, borderRadius: 'var(--radius-squircle)', background: 'var(--info-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--info)' }}>
                <TrendingUp size={17} />
              </div>
            </div>
            <div style={{ fontSize: 32, fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1, letterSpacing: '-0.03em', marginBottom: 8, fontVariantNumeric: 'tabular-nums' }}>
              {active}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: 'var(--text-muted)' }}>
              <span style={{ color: 'var(--info)', fontWeight: 600, background: 'var(--info-bg)', padding: '2px 8px', borderRadius: 'var(--radius-pill)' }}>
                {total > 0 ? Math.round((active / total) * 100) : 0}% active
              </span>
              <span>Under review / tests</span>
            </div>
          </div>

          {/* Card 3: Offers Received */}
          <div className="vessa-card" style={{ padding: '20px 22px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-secondary)' }}>
                Offers Received
              </span>
              <div style={{ width: 34, height: 34, borderRadius: 'var(--radius-squircle)', background: 'var(--success-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--success)' }}>
                <Trophy size={17} />
              </div>
            </div>
            <div style={{ fontSize: 32, fontWeight: 800, color: 'var(--success)', lineHeight: 1, letterSpacing: '-0.03em', marginBottom: 8, fontVariantNumeric: 'tabular-nums' }}>
              {offers}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: 'var(--text-muted)' }}>
              <span style={{ color: 'var(--success)', fontWeight: 600, background: 'var(--success-bg)', padding: '2px 8px', borderRadius: 'var(--radius-pill)' }}>
                {offers > 0 ? 'Offer secured' : 'Pending outcome'}
              </span>
              <span>Final selection</span>
            </div>
          </div>

          {/* Card 4: Response Rate */}
          <div className="vessa-card" style={{ padding: '20px 22px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-secondary)' }}>
                Response Rate
              </span>
              <div style={{ width: 34, height: 34, borderRadius: 'var(--radius-squircle)', background: 'var(--purple-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--purple)' }}>
                <CheckCircle2 size={17} />
              </div>
            </div>
            <div style={{ fontSize: 32, fontWeight: 800, color: responseRate !== null ? 'var(--text-primary)' : 'var(--text-muted)', lineHeight: 1, letterSpacing: '-0.03em', marginBottom: 8, fontVariantNumeric: 'tabular-nums' }}>
              {responseRate !== null ? `${responseRate}%` : '—'}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: 'var(--text-muted)' }}>
              <span style={{ color: 'var(--purple)', fontWeight: 600, background: 'var(--purple-bg)', padding: '2px 8px', borderRadius: 'var(--radius-pill)' }}>
                {responseRate !== null ? 'Evaluated' : 'Awaiting data'}
              </span>
              <span>Conversion funnel</span>
            </div>
          </div>
        </section>
      )}

      {/* ─── 4. "YOUR NEXT MOVES" & UPCOMING DEADLINES ────────────────────── */}
      <section style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.8fr) minmax(0, 1.2fr)', gap: 24, marginBottom: 28, alignItems: 'start' }}>
        
        {/* Left: YOUR NEXT MOVES */}
        <div className="card" style={{ padding: 22 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18, borderBottom: '1px solid var(--border)', paddingBottom: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--danger)' }} />
              <h2 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                Your Next Moves
              </h2>
            </div>
            <span style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 500 }}>
              Prioritized by urgency ({nextMoves.length} actions)
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {nextMoves.map(move => (
              <div
                key={move.id}
                style={{
                  background: 'var(--surface)',
                  border: '1px solid var(--border)',
                  borderRadius: 9,
                  padding: '12px 16px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 12,
                  transition: 'border-color 0.15s ease, box-shadow 0.15s ease'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, flex: 1, minWidth: 240 }}>
                  <span style={{
                    fontSize: 10.5,
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                    padding: '3px 8px',
                    borderRadius: 4,
                    background: move.bg,
                    color: move.color,
                    border: `1px solid ${move.border}`,
                    whiteSpace: 'nowrap',
                    marginTop: 2
                  }}>
                    {move.badge}
                  </span>
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>
                      {move.title}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)', margin: '2px 0' }}>
                      {move.subtitle}
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)', fontWeight: 500 }}>
                      {move.detail}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={move.onClick}
                  style={{
                    background: 'var(--surface)',
                    border: '1px solid var(--border)',
                    color: 'var(--text-primary)',
                    padding: '7px 14px',
                    borderRadius: 6,
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    whiteSpace: 'nowrap',
                    boxShadow: 'var(--shadow-sm)'
                  }}
                >
                  {move.actionLabel} <ChevronRight size={13} />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Right: UPCOMING DEADLINES */}
        <div className="card" style={{ padding: 22 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18, borderBottom: '1px solid var(--border)', paddingBottom: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              <CalendarDays size={16} color="var(--primary-brand)" />
              <h2 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                Upcoming Deadlines
              </h2>
            </div>
            <Link to="/calendar" style={{ fontSize: 12, color: 'var(--primary-brand)', fontWeight: 600, textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 3 }}>
              View Calendar <ArrowRight size={13} />
            </Link>
          </div>

          {/* Group: Today */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--danger)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 5 }}>
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--danger)' }} /> TODAY
              </div>
              {upcomingDeadlinesGrouped.today.length === 0 ? (
                <div style={{ fontSize: 12.5, color: 'var(--text-muted)', fontStyle: 'italic', padding: '6px 0 6px 12px', borderLeft: '2px solid var(--border)' }}>
                  No deadlines closing today.
                </div>
              ) : (
                upcomingDeadlinesGrouped.today.map(opp => (
                  <div
                    key={opp._id}
                    onClick={() => navigate(`/opportunities/${opp._id}`)}
                    style={{
                      background: 'var(--danger-bg)', border: '1px solid var(--border)', borderRadius: 6, padding: '10px 12px',
                      display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', marginBottom: 6
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--danger)' }}>{opp.company}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>{opp.role} • Closes today</div>
                    </div>
                    <ArrowRight size={13} color="var(--danger)" />
                  </div>
                ))
              )}
            </div>

            {/* Group: Tomorrow */}
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--warning)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 5 }}>
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--warning)' }} /> TOMORROW
              </div>
              {upcomingDeadlinesGrouped.tomorrow.length === 0 ? (
                <div style={{ fontSize: 12.5, color: 'var(--text-muted)', fontStyle: 'italic', padding: '6px 0 6px 12px', borderLeft: '2px solid var(--border)' }}>
                  No deadlines tomorrow.
                </div>
              ) : (
                upcomingDeadlinesGrouped.tomorrow.map(opp => (
                  <div
                    key={opp._id}
                    onClick={() => navigate(`/opportunities/${opp._id}`)}
                    style={{
                      background: 'var(--warning-bg)', border: '1px solid var(--border)', borderRadius: 6, padding: '10px 12px',
                      display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', marginBottom: 6
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--warning)' }}>{opp.company}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>{opp.role} • 24h remaining</div>
                    </div>
                    <ArrowRight size={13} color="var(--warning)" />
                  </div>
                ))
              )}
            </div>

            {/* Group: Later This Week / Month */}
            {upcomingDeadlinesGrouped.later.length > 0 && (
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>
                  UPCOMING SCHEDULE
                </div>
                {upcomingDeadlinesGrouped.later.map(grp => (
                  <div key={grp.dateLabel} style={{ marginBottom: 10 }}>
                    <span style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--primary-brand-text)', background: 'var(--primary-brand-light)', padding: '2px 6px', borderRadius: 4 }}>
                      {grp.dateLabel}
                    </span>
                    {grp.items.map(opp => (
                      <div
                        key={opp._id}
                        onClick={() => navigate(`/opportunities/${opp._id}`)}
                        style={{
                          background: 'var(--card-subtle)', border: '1px solid var(--border)', borderRadius: 6, padding: '8px 12px',
                          display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', marginTop: 4
                        }}
                      >
                        <div>
                          <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>{opp.company}</div>
                          <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>{opp.role}</div>
                        </div>
                        <ArrowRight size={12} color="var(--text-muted)" />
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}

            {/* Smart Empty State if 0 deadlines */}
            {upcomingDeadlinesGrouped.today.length === 0 && 
             upcomingDeadlinesGrouped.tomorrow.length === 0 && 
             upcomingDeadlinesGrouped.later.length === 0 && (
              <div style={{ textAlign: 'center', padding: '24px 12px', background: 'var(--card-subtle)', borderRadius: 8, border: '1px dashed var(--border)' }}>
                <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 4 }}>
                  You are clear for now.
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 12 }}>
                  No upcoming deadlines in the next 7 days.
                </div>
                <Link
                  to="/opportunities"
                  style={{ fontSize: 12, fontWeight: 600, color: 'var(--primary-brand)', textDecoration: 'none' }}
                >
                  View all opportunities →
                </Link>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ─── 5. APPLICATION PIPELINE (REDESIGNED VISUAL PIPELINE) ─────────── */}
      {!focusMode && (
        <section className="card" style={{ padding: 22, marginBottom: 28 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, borderBottom: '1px solid var(--border)', paddingBottom: 14 }}>
            <div>
              <h2 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                Application Pipeline
              </h2>
              <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                Click any recruitment stage to view filtered opportunities
              </span>
            </div>
            <Link to="/opportunities" style={{ fontSize: 12.5, color: 'var(--primary-brand)', fontWeight: 600, textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 4 }}>
              View All Opportunities <ArrowRight size={14} />
            </Link>
          </div>

          {/* Visual Step-by-Step Pipeline Flow */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 10, alignItems: 'stretch' }}>
            {PIPELINE_STAGES.map((stage, idx) => {
              const count = stats?.byStatus?.[stage.key] ?? opportunities.filter(o => o.status === stage.key).length;
              const pctOfTotal = total > 0 ? Math.round((count / total) * 100) : 0;

              return (
                <div
                  key={stage.key}
                  onClick={() => navigate('/opportunities')}
                  style={{
                    background: count > 0 ? stage.bg : 'var(--card-subtle)',
                    border: `1px solid ${count > 0 ? stage.border : 'var(--border)'}`,
                    borderRadius: 8,
                    padding: '14px 12px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                    position: 'relative'
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                      <span style={{ fontSize: 11, fontWeight: 700, color: count > 0 ? stage.color : 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                        {stage.label}
                      </span>
                      {idx < PIPELINE_STAGES.length - 1 && (
                        <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>→</span>
                      )}
                    </div>
                    <div style={{ fontSize: 24, fontWeight: 800, color: count > 0 ? stage.color : 'var(--text-muted)', fontFamily: 'JetBrains Mono, monospace' }}>
                      {count}
                    </div>
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 8 }}>
                    {pctOfTotal}% of pipeline
                  </div>
                </div>
              );
            })}
          </div>

          {/* Conversion Funnel & Due in 48h Priority */}
          {(() => {
            const getStageCount = (k) => stats?.byStatus?.[k] ?? opportunities.filter(o => o.status === k).length;
            const appliedPlus = getStageCount('applied') + getStageCount('oa') + getStageCount('interview') + getStageCount('hr') + getStageCount('offer');
            const oaPlus = getStageCount('oa') + getStageCount('interview') + getStageCount('hr') + getStageCount('offer');
            const interviewPlus = getStageCount('interview') + getStageCount('hr') + getStageCount('offer');
            const offerCount = getStageCount('offer');
            const pct = (num, den) => (den > 0 ? `${Math.round((num / den) * 100)}%` : '0%');

            const in48h = new Date(now.getTime() + 48 * 60 * 60 * 1000);
            const urgentUnapplied = opportunities.filter(
              (o) => o.status === 'not_applied' && o.deadline && new Date(o.deadline) >= now && new Date(o.deadline) <= in48h
            );

            return (
              <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, padding: '10px 14px', background: 'var(--card-subtle)', borderRadius: 8, border: '1px solid var(--border)', fontSize: 12 }}>
                  <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', color: 'var(--text-secondary)' }}>
                    <span>Applied → OA: <strong style={{ color: 'var(--text-primary)' }}>{pct(oaPlus, appliedPlus)}</strong></span>
                    <span>OA → Interview: <strong style={{ color: 'var(--text-primary)' }}>{pct(interviewPlus, oaPlus)}</strong></span>
                    <span>Interview → Offer: <strong style={{ color: 'var(--text-primary)' }}>{pct(offerCount, interviewPlus)}</strong></span>
                  </div>
                  <span style={{ color: 'var(--text-secondary)' }}>
                    <strong>{rejected}</strong> closed without offer
                  </span>
                </div>

                {urgentUnapplied.length > 0 && (
                  <div style={{ padding: '10px 14px', background: 'var(--warning-bg)', borderRadius: 8, border: '1px solid var(--border)', fontSize: 12 }}>
                    <div style={{ fontWeight: 700, color: 'var(--warning)', marginBottom: 6 }}>
                      Due in 48h &amp; Not Applied ({urgentUnapplied.length})
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                      {urgentUnapplied.slice(0, 4).map((u) => (
                        <Link
                          key={u._id}
                          to={`/opportunities/${u._id}`}
                          className="btn btn-secondary btn-sm"
                        >
                          {u.company} — {u.role}
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })()}
        </section>
      )}

      {/* ─── 6. APPLICATION MOMENTUM & OPPORTUNITY MATCH ─────────────────── */}
      {!focusMode && (
        <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 24, marginBottom: 28 }}>
          
          {/* APPLICATION MOMENTUM (Clean SVG Line Chart) */}
          <div className="card" style={{ padding: 22 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div>
                <h2 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                  Application Momentum
                </h2>
                <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  Weekly added applications (last 30 days)
                </span>
              </div>
              <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--info)', background: 'var(--info-bg)', padding: '3px 8px', borderRadius: 4 }}>
                Last 30 Days
              </span>
            </div>

            {/* SVG Line Sparkline Chart */}
            <div style={{ height: 130, width: '100%', position: 'relative', marginTop: 10, marginBottom: 14 }}>
              <svg width="100%" height="100%" viewBox="0 0 320 100" preserveAspectRatio="none" style={{ overflow: 'visible' }}>
                <defs>
                  <linearGradient id="momentumGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--primary-blue)" stopOpacity="0.25" />
                    <stop offset="100%" stopColor="var(--primary-blue)" stopOpacity="0.0" />
                  </linearGradient>
                </defs>

                {/* Grid guidelines */}
                <line x1="0" y1="20" x2="320" y2="20" stroke="var(--border)" strokeWidth="1" strokeDasharray="3 3" />
                <line x1="0" y1="60" x2="320" y2="60" stroke="var(--border)" strokeWidth="1" strokeDasharray="3 3" />

                {/* Calculate coordinates */}
                {(() => {
                  const maxC = Math.max(...momentumWeeks.map(w => w.count), 2);
                  const points = momentumWeeks.map((w, idx) => {
                    const x = 30 + idx * 86;
                    const y = 80 - (w.count / maxC) * 60;
                    return { x, y, count: w.count };
                  });

                  const dPath = points.reduce((acc, p, i) => `${acc} ${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`, '');
                  const dArea = `${dPath} L ${points[points.length - 1].x} 90 L ${points[0].x} 90 Z`;

                  return (
                    <>
                      <path d={dArea} fill="url(#momentumGrad)" />
                      <path d={dPath} fill="none" stroke="var(--primary-blue)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                      {points.map((p, i) => (
                        <g key={i}>
                          <circle cx={p.x} cy={p.y} r="4" fill="var(--surface)" stroke="var(--primary-blue)" strokeWidth="2.5" />
                          <text x={p.x} y={p.y - 8} textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--text-primary)">
                            {p.count}
                          </text>
                        </g>
                      ))}
                    </>
                  );
                })()}
              </svg>
            </div>

            {/* X-Axis labels */}
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0 16px', fontSize: 11, color: 'var(--text-muted)', fontWeight: 600 }}>
              {momentumWeeks.map(w => (
                <span key={w.label}>{w.label}</span>
              ))}
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 16, paddingTop: 12, borderTop: '1px solid var(--border)', fontSize: 12 }}>
              <span style={{ color: 'var(--text-secondary)' }}>
                <strong style={{ color: 'var(--text-primary)' }}>{active}</strong> applications active
              </span>
              <span style={{ color: 'var(--success)', fontWeight: 600 }}>
                +{addedThisMonth} added this month
              </span>
            </div>
          </div>

          {/* OPPORTUNITY MATCH ("Opportunities Worth a Look") */}
          <div className="card" style={{ padding: 22 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div>
                <h2 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                  Opportunities Worth a Look
                </h2>
                <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  Matches based on Profile Vault skills
                </span>
              </div>
              <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--primary-brand-text)', background: 'var(--primary-brand-light)', padding: '3px 8px', borderRadius: 4 }}>
                Profile Match
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {opportunityMatches.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '28px 12px', color: 'var(--text-muted)', fontSize: 13 }}>
                  Add opportunities and update Profile Vault skills to calculate matching rankings.
                </div>
              ) : (
                opportunityMatches.map(opp => (
                  <div
                    key={opp._id}
                    style={{
                      background: 'var(--surface)',
                      border: '1px solid var(--border)',
                      borderRadius: 8,
                      padding: '11px 14px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 12
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--success)', background: 'var(--success-bg)', border: '1px solid var(--border)', padding: '1px 6px', borderRadius: 4 }}>
                          {opp.matchScore}% MATCH
                        </span>
                        <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text-primary)' }}>{opp.company}</div>
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>{opp.role}</div>
                      {opp.matchedTags && opp.matchedTags.length > 0 && (
                        <div style={{ display: 'flex', gap: 4, marginTop: 4, flexWrap: 'wrap' }}>
                          {opp.matchedTags.map(t => (
                            <span key={t} style={{ fontSize: 10, color: 'var(--text-secondary)', background: 'var(--card-subtle)', padding: '1px 5px', borderRadius: 3 }}>
                              {t}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => navigate(`/opportunities/${opp._id}`)}
                      style={{
                        background: 'var(--card-subtle)',
                        border: '1px solid var(--border)',
                        color: 'var(--text-primary)',
                        padding: '6px 12px',
                        borderRadius: 6,
                        fontSize: 12,
                        fontWeight: 600,
                        cursor: 'pointer',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      View
                    </button>
                  </div>
                ))
              )}
            </div>

            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 12, fontStyle: 'italic' }}>
              ✦ Profile match is estimated based on your Profile Vault skills & department.
            </div>
          </div>
        </section>
      )}

      {/* ─── 7. OPPTRACK INTELLIGENCE (3 COMPACT AI INSIGHT CARDS) ────────── */}
      {!focusMode && (
        <section style={{ marginBottom: 28 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 12 }}>
            <Sparkles size={15} color="var(--primary-brand)" />
            <h2 style={{ fontSize: 14, fontWeight: 700, color: 'var(--primary-brand)', textTransform: 'uppercase', letterSpacing: '0.06em', margin: 0 }}>
              OppTrack Intelligence
            </h2>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16 }}>
            {/* Card 1: Application Pattern */}
            <div className="card" style={{ padding: 18, background: 'var(--surface)', border: '1px solid var(--border)', borderTop: '3px solid var(--primary-brand)' }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--primary-brand)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 5 }}>
                <Sparkles size={13} /> Application Pattern
              </div>
              <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5, marginBottom: 14 }}>
                {aiInsights.pattern}
              </div>
              <Link to="/opportunities" style={{ fontSize: 12, fontWeight: 700, color: 'var(--primary-brand)', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 4 }}>
                View analysis <ArrowRight size={12} />
              </Link>
            </div>

            {/* Card 2: Deadline Insight */}
            <div className="card" style={{ padding: 18, background: 'var(--surface)', border: '1px solid var(--border)', borderTop: '3px solid var(--info)' }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--info)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 5 }}>
                <Clock size={13} /> Deadline Insight
              </div>
              <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5, marginBottom: 14 }}>
                {aiInsights.deadlines}
              </div>
              <Link to="/calendar" style={{ fontSize: 12, fontWeight: 700, color: 'var(--info)', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 4 }}>
                Review deadlines <ArrowRight size={12} />
              </Link>
            </div>

            {/* Card 3: Profile Insight */}
            <div className="card" style={{ padding: 18, background: 'var(--surface)', border: '1px solid var(--border)', borderTop: '3px solid var(--success)' }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--success)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 5 }}>
                <ShieldCheck size={13} /> Profile Readiness
              </div>
              <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5, marginBottom: 14 }}>
                {aiInsights.profile}
              </div>
              <Link to="/profile" style={{ fontSize: 12, fontWeight: 700, color: 'var(--success)', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 4 }}>
                Complete profile <ArrowRight size={12} />
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* ─── 8. RECENT ACTIVITY & CAREER PROGRESS ─────────────────────────── */}
      {!focusMode && (
        <section style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.8fr) minmax(0, 1.2fr)', gap: 24, alignItems: 'start' }}>
          
          {/* RECENT ACTIVITY (Latest 5 Logs) */}
          <div className="card" style={{ padding: 22 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, borderBottom: '1px solid var(--border)', paddingBottom: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                <Activity size={16} color="var(--primary-blue)" />
                <h2 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                  Recent Activity
                </h2>
              </div>
              <Link to="/history" style={{ fontSize: 12, color: 'var(--primary-blue)', fontWeight: 600, textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 4 }}>
                View Activity Log <ArrowRight size={13} />
              </Link>
            </div>

            {recentLogs.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {recentLogs.slice(0, 5).map(log => {
                  const formattedDate = new Date(log.createdAt).toLocaleDateString('en-IN', { month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit' });
                  return (
                    <div key={log._id} style={{ display: 'flex', alignItems: 'flex-start', gap: 11, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>
                      <div style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--primary-blue)', marginTop: 6, flexShrink: 0 }} />
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 13, color: 'var(--text-primary)', fontWeight: 500, lineHeight: 1.4 }}>
                          {log.description}
                        </div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
                          {formattedDate}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div style={{ fontSize: 13, color: 'var(--text-muted)', fontStyle: 'italic', padding: '16px 0' }}>
                No recent activity logged yet.
              </div>
            )}
          </div>

          {/* CAREER PROGRESS ("Your Placement Journey") */}
          <div className="card" style={{ padding: 22 }}>
            <div style={{ marginBottom: 16, borderBottom: '1px solid var(--border)', paddingBottom: 12 }}>
              <h2 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', margin: '0 0 2px 0' }}>
                Your Placement Journey
              </h2>
              <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                Recruitment funnel conversion
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {/* Stage 1: Applications */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 4 }}>
                  <span>Applications Tracked</span>
                  <span style={{ fontFamily: 'JetBrains Mono, monospace' }}>{total}</span>
                </div>
                <div style={{ height: 6, background: 'var(--card-subtle)', borderRadius: 3, overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: total > 0 ? '100%' : '0%', background: 'var(--primary-blue)', borderRadius: 3 }} />
                </div>
              </div>

              {/* Stage 2: Assessments */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 4 }}>
                  <span>Assessments Reached</span>
                  <span style={{ fontFamily: 'JetBrains Mono, monospace' }}>{stats?.byStatus?.oa || 0}</span>
                </div>
                <div style={{ height: 6, background: 'var(--card-subtle)', borderRadius: 3, overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: total > 0 ? `${Math.round(((stats?.byStatus?.oa || 0) / total) * 100)}%` : '0%', background: 'var(--warning)', borderRadius: 3 }} />
                </div>
              </div>

              {/* Stage 3: Interviews */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 4 }}>
                  <span>Interviews Scheduled</span>
                  <span style={{ fontFamily: 'JetBrains Mono, monospace' }}>{(stats?.byStatus?.interview || 0) + (stats?.byStatus?.hr || 0)}</span>
                </div>
                <div style={{ height: 6, background: 'var(--card-subtle)', borderRadius: 3, overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: total > 0 ? `${Math.round((((stats?.byStatus?.interview || 0) + (stats?.byStatus?.hr || 0)) / total) * 100)}%` : '0%', background: '#EA580C', borderRadius: 3 }} />
                </div>
              </div>

              {/* Stage 4: Offers */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 4 }}>
                  <span>Offers Secured</span>
                  <span style={{ fontFamily: 'JetBrains Mono, monospace' }}>{offers}</span>
                </div>
                <div style={{ height: 6, background: 'var(--card-subtle)', borderRadius: 3, overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: total > 0 ? `${Math.round((offers / total) * 100)}%` : '0%', background: 'var(--success)', borderRadius: 3 }} />
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ─── 9. "ASK OPPTRACK" COMMAND PANEL (SLIDE-OVER DRAWER) ─────────── */}
      {showAiPanel && (
        <div 
          onClick={() => setShowAiPanel(false)}
          className="modal-backdrop-motion"
          style={{ position: 'fixed', inset: 0, background: 'rgba(11, 17, 32, 0.6)', backdropFilter: 'blur(4px)', zIndex: 1000, display: 'flex', justifyContent: 'flex-end' }}
        >
          <div 
            onClick={e => e.stopPropagation()}
            style={{ width: '100%', maxWidth: 440, background: 'var(--surface)', borderLeft: '1px solid var(--border)', height: '100%', boxShadow: 'var(--shadow-lg)', display: 'flex', flexDirection: 'column' }}
          >
            {/* Header */}
            <div style={{ padding: '20px 22px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Sparkles size={17} color="var(--primary-brand)" />
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: 'var(--text-primary)' }}>
                  ✦ Ask OppTrack
                </h3>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {aiAnswers.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setAiAnswers([])}
                    style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 4, padding: '4px 8px', borderRadius: 4 }}
                    title="Clear history"
                  >
                    <Trash2 size={13} /> Clear
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowAiPanel(false)}
                  style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 4 }}
                  title="Close (Esc)"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Content & Suggested Prompts */}
            <div style={{ padding: 22, flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 18 }}>
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>
                  Ask with 1-Click
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {[
                    'What should I focus on today?',
                    'Which applications need follow-up?',
                    'Show my upcoming deadlines',
                    'Do I have any interviews scheduled?',
                    'Which opportunities match my profile?',
                    'Analyze my application pipeline',
                  ].map(prompt => (
                    <button
                      key={prompt}
                      type="button"
                      disabled={isAiAnswering}
                      onClick={() => handleAskOppTrack(prompt)}
                      style={{
                        textAlign: 'left',
                        background: 'var(--card-subtle)',
                        border: '1px solid var(--border)',
                        color: 'var(--text-primary)',
                        padding: '9px 12px',
                        borderRadius: 6,
                        fontSize: 12.5,
                        fontWeight: 500,
                        cursor: isAiAnswering ? 'not-allowed' : 'pointer',
                        transition: 'background 0.15s ease'
                      }}
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>

              {/* Answers feed */}
              {isAiAnswering && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--primary-brand)', fontSize: 13, fontWeight: 600, background: 'var(--primary-brand-light)', padding: '10px 14px', borderRadius: 8 }}>
                  <div className="spinner" style={{ width: 14, height: 14 }} /> OppTrack is analyzing your data…
                </div>
              )}

              {aiAnswers.length === 0 && !isAiAnswering && (
                <div style={{ textAlign: 'center', padding: '16px 14px', background: 'var(--card-subtle)', borderRadius: 8, border: '1px dashed var(--border)' }}>
                  <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                    Click any quick prompt above or type a custom question below to get instant answers about your deadlines, interviews, and applications.
                  </p>
                </div>
              )}

              {aiAnswers.map((item, idx) => (
                <div key={idx} style={{ background: 'var(--card-subtle)', border: '1px solid var(--border)', borderRadius: 8, padding: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--primary-brand)' }}>
                      Q: {item.query}
                    </div>
                    {item.time && (
                      <span style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: 'JetBrains Mono, monospace' }}>
                        {new Date(item.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--text-primary)', whiteSpace: 'pre-line', lineHeight: 1.55 }}>
                    {item.answer}
                  </div>
                </div>
              ))}
            </div>

            {/* Input Bar */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (aiQuery.trim()) handleAskOppTrack(aiQuery);
              }}
              style={{ padding: '16px 22px', borderTop: '1px solid var(--border)', display: 'flex', gap: 8 }}
            >
              <input
                ref={aiInputRef}
                type="text"
                placeholder="Ask about deadlines, interviews, companies, stats..."
                value={aiQuery}
                disabled={isAiAnswering}
                onChange={e => setAiQuery(e.target.value)}
                style={{ flex: 1, padding: '9px 12px', borderRadius: 6, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--text-primary)', fontSize: 13, outline: 'none' }}
              />
              <button
                type="submit"
                disabled={!aiQuery.trim() || isAiAnswering}
                style={{ 
                  background: (!aiQuery.trim() || isAiAnswering) ? 'var(--text-muted)' : 'var(--primary-brand)', 
                  color: '#FFFFFF', 
                  border: 'none', 
                  padding: '9px 14px', 
                  borderRadius: 6, 
                  cursor: (!aiQuery.trim() || isAiAnswering) ? 'not-allowed' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <Send size={14} />
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
