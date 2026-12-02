import fs from 'fs';

let code = fs.readFileSync('src/components/events/TeklozyHackathonRedesign.tsx', 'utf8').replace(/\r\n/g, '\n');

// 1. Update updateReg, updateMember, openRegistration, add closeRegistrationModal + validators
const target1 = `  const updateReg = (k: string, v: unknown) => setReg((p) => ({ ...p, [k]: v }));
  const updateMember = (index: number, k: string, v: string) => {
    setAdditionalMembers((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [k]: v };
      return copy;
    });
  };

  const totalFee = reg.teamSize * 150;

  const openRegistration = (preselectedTrack?: string, preselectedProblem?: string) => {
    setStep(0);
    setRegDone(false);
    if (preselectedTrack) updateReg('track', preselectedTrack);
    if (preselectedProblem) updateReg('problem', preselectedProblem);
    setRegOpen(true);
  };`;

const replace1 = `  const updateReg = (k: string, v: unknown) => {
    setFormError('');
    setReg((p) => ({ ...p, [k]: v }));
  };
  const updateMember = (index: number, k: string, v: string) => {
    setFormError('');
    setAdditionalMembers((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [k]: v };
      return copy;
    });
  };

  const totalFee = reg.teamSize * 150;

  const openRegistration = (preselectedTrack?: string, preselectedProblem?: string) => {
    setStep(0);
    setRegDone(false);
    setFormError('');
    setDialog('');
    if (preselectedTrack) updateReg('track', preselectedTrack);
    if (preselectedProblem) updateReg('problem', preselectedProblem);
    setRegOpen(true);
  };

  const closeRegistrationModal = () => {
    setRegOpen(false);
    setFormError('');
    setDialog('');
  };

  const validateStep0 = (): boolean => {
    if (!reg.name.trim()) {
      setFormError('Please enter the Team Leader full name.');
      return false;
    }
    const emailRegex = /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/;
    if (!reg.email.trim() || !emailRegex.test(reg.email.trim())) {
      setFormError('Please enter a valid email address for the Team Leader.');
      return false;
    }
    if (reg.phone.replace(/\\D/g, '').length < 10) {
      setFormError('Please enter a valid 10-digit mobile number for the Team Leader.');
      return false;
    }
    if (!reg.college.trim()) {
      setFormError('Please enter your college / institution name.');
      return false;
    }
    if (!reg.department.trim()) {
      setFormError('Please enter your department / branch.');
      return false;
    }
    setFormError('');
    return true;
  };

  const validateStep1 = (): boolean => {
    if (!reg.teamName.trim()) {
      setFormError('Please enter a team name before continuing.');
      return false;
    }
    const emailRegex = /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/;
    const extraCount = reg.teamSize - 1;
    for (let i = 0; i < extraCount; i++) {
      const m = additionalMembers[i];
      const num = i + 2;
      if (!m.name.trim()) {
        setFormError(\`Please enter Member \${num} full name.\`);
        return false;
      }
      if (!m.email.trim() || !emailRegex.test(m.email.trim())) {
        setFormError(\`Please enter a valid email address for Member \${num}.\`);
        return false;
      }
      if (m.phone.replace(/\\D/g, '').length < 10) {
        setFormError(\`Please enter a valid 10-digit phone number for Member \${num}.\`);
        return false;
      }
      if (!m.college.trim()) {
        setFormError(\`Please enter college / institution name for Member \${num}.\`);
        return false;
      }
    }
    setFormError('');
    return true;
  };`;

if (!code.includes(target1)) throw new Error('target1 not found');
code = code.replace(target1, replace1);

// 2. Fix handleCompleteRegistration
const target2 = `  const handleCompleteRegistration = async () => {
    setIsProcessing(true);
    try {
      const extraCount = reg.teamSize - 1;
      const detailedMembers: TeamMember[] = additionalMembers.slice(0, extraCount).map((m, idx) => ({
        name: m.name.trim(),
        email: m.email.trim(),
        phone: m.phone.trim(),
        college: m.college.trim(),
        department: m.department.trim(),
        year: m.year,
        github: m.github.trim(),
        linkedin: m.linkedin.trim(),
        role: \`Member \${idx + 2}\`,
      }));

      const regResult = await registerForEvent({
        eventId: 'teklozy-hackathon-2026',
        eventTitle: 'Teklozy Hackathon 2026',
        name: reg.name.trim(),
        email: reg.email.trim(),
        phone: reg.phone.trim(),
        college: reg.college.trim(),
        academicYear: reg.year,
        track: reg.track,
        challengeTitle: reg.problem,
        teamName: reg.teamName.trim(),
        teamSize: reg.teamSize,
        paymentAmount: totalFee,
        paymentStatus: 'paid',
        teamMembersDetailed: detailedMembers,
      });

      setConfirmedPassId(regResult.id);
      if (onRegisteredSuccess) {
        onRegisteredSuccess(regResult);
      }
      setRegDone(true);
    } catch {
      setDialog('Registration completed in local mode. Pass generated.');
      setConfirmedPassId(\`TK-EVT-2026-\${Math.floor(10000 + Math.random() * 90000)}\`);
      setRegDone(true);
    } finally {
      setIsProcessing(false);
    }
  };`;

const replace2 = `  const handleCompleteRegistration = async () => {
    setIsProcessing(true);
    setFormError('');
    try {
      const extraCount = reg.teamSize - 1;
      const detailedMembers: TeamMember[] = additionalMembers.slice(0, extraCount).map((m, idx) => ({
        name: m.name.trim(),
        email: m.email.trim(),
        phone: m.phone.trim(),
        college: m.college.trim(),
        department: m.department.trim(),
        year: m.year,
        github: m.github.trim(),
        linkedin: m.linkedin.trim(),
        role: \`Member \${idx + 2}\`,
      }));

      const regResult = await registerForEvent({
        eventId: 'teklozy-hackathon-2026',
        eventTitle: 'Teklozy Hackathon 2026',
        fullName: reg.name.trim(),
        email: reg.email.trim(),
        phone: reg.phone.trim(),
        college: reg.college.trim(),
        degree: 'B.Tech / Undergraduate',
        branch: reg.department.trim() || 'Computer Science',
        currentYear: reg.year,
        location: 'Chalapathi Institute of Engineering and Technology, Guntur',
        participationType: 'Team',
        teamName: reg.teamName.trim(),
        teamSize: reg.teamSize,
        teamMembers: detailedMembers,
        preferredDomain: reg.track,
        technicalSkills: TRACKS_DATA.find((t) => t.name === reg.track)?.skills || [],
        experienceLevel: 'Intermediate',
        githubUrl: reg.github.trim() || undefined,
        linkedinUrl: reg.linkedin.trim() || undefined,
        motivation: \`Selected Challenge: \${reg.problem} (\${reg.track})\`,
        challengeTitle: reg.problem,
        paymentAmount: totalFee,
        paymentStatus: 'paid',
        teamMembersDetailed: detailedMembers,
      });

      setConfirmedPassId(regResult.id);
      if (onRegisteredSuccess) {
        onRegisteredSuccess(regResult);
      }
      setRegDone(true);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to complete registration. Please check your details.';
      setFormError(msg);
    } finally {
      setIsProcessing(false);
    }
  };`;

if (!code.includes(target2)) throw new Error('target2 not found');
code = code.replace(target2, replace2);

// 3. Fix modal close handlers
code = code
  .replace('<div className="registration-backdrop" onClick={() => setRegOpen(false)}>', '<div className="registration-backdrop" onClick={closeRegistrationModal}>')
  .replace('<button className="registration-close" onClick={() => setRegOpen(false)}>', '<button className="registration-close" onClick={closeRegistrationModal}>')
  .replace('<button className="pill-button dark" onClick={() => setRegOpen(false)}>', '<button className="pill-button dark" onClick={closeRegistrationModal}>');

// 4. Fix Year of study options
const targetYear = `                              <option>1st Year (Freshman)</option>
                              <option>2nd Year (Sophomore)</option>
                              <option>3rd Year (Junior)</option>
                              <option>4th Year (Senior)</option>
                              <option>Postgraduate / Alumni</option>`;

const replaceYear = `                              <option value="1st Year">1st Year</option>
                              <option value="2nd Year">2nd Year</option>
                              <option value="3rd Year">3rd Year</option>
                              <option value="4th Year">4th Year</option>
                              <option value="Postgraduate / Alumni">Postgraduate / Alumni</option>`;

if (!code.includes(targetYear)) throw new Error('targetYear not found');
code = code.replace(targetYear, replaceYear);

// 5. Fix Problem statement dropdown + clear statement preview box
const targetProblemSelect = `                          <label>
                            Problem statement *
                            <select
                              value={reg.problem}
                              onChange={(e) => updateReg('problem', e.target.value)}
                            >
                              {TRACKS_DATA.find((t) => t.name === reg.track)?.problems.map((p) => (
                                <option key={p.title} value={p.title}>
                                  {p.title}
                                </option>
                              ))}
                            </select>
                          </label>`;

const replaceProblemSelect = `                          <label>
                            Problem statement *
                            <select
                              value={reg.problem}
                              onChange={(e) => updateReg('problem', e.target.value)}
                            >
                              {TRACKS_DATA.find((t) => t.name === reg.track)?.problems.map((p) => (
                                <option key={p.title} value={p.title}>
                                  {p.title} — {p.concept.slice(0, 65)}...
                                </option>
                              ))}
                            </select>
                          </label>
                          {(() => {
                            const activeProb = TRACKS_DATA.find((t) => t.name === reg.track)?.problems.find((p) => p.title === reg.problem);
                            if (!activeProb) return null;
                            return (
                              <div className="full-field" style={{ background: '#fff8ed', border: '1px solid #f3dfc4', borderRadius: '10px', padding: '12px 14px', fontSize: '12.5px', color: '#102942', lineHeight: 1.5 }}>
                                <strong style={{ color: '#9d4d32', display: 'block', fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: '3px' }}>
                                  Selected Statement: {activeProb.title}
                                </strong>
                                {activeProb.concept}
                              </div>
                            );
                          })()}`;

if (!code.includes(targetProblemSelect)) throw new Error('targetProblemSelect not found');
code = code.replace(targetProblemSelect, replaceProblemSelect);

// 6. Add inline formError banner inside .registration-stage and replace Continue validation
const targetStage = `                  <div className="registration-stage">`;
const replaceStage = `                  <div className="registration-stage">
                    {formError && (
                      <div style={{ background: '#FEF2F2', border: '1px solid #FECACA', color: '#B91C1C', padding: '10px 14px', borderRadius: '10px', fontSize: '12.5px', fontWeight: 600, marginBottom: '14px' }}>
                        {formError}
                      </div>
                    )}`;

if (!code.includes(targetStage)) throw new Error('targetStage not found');
code = code.replace(targetStage, replaceStage);

const targetContinue = `                      onClick={() => {
                        if (step === 0 && (!reg.name || !reg.email || !reg.phone || !reg.college)) {
                          setDialog('Please complete all required Team Leader details before continuing.');
                          return;
                        }
                        if (step === 1 && !reg.teamName) {
                          setDialog('Please enter a team name before continuing.');
                          return;
                        }
                        setStep(step + 1);
                      }}`;

const replaceContinue = `                      onClick={() => {
                        if (step === 0 && !validateStep0()) return;
                        if (step === 1 && !validateStep1()) return;
                        setStep(step + 1);
                      }}`;

if (!code.includes(targetContinue)) throw new Error('targetContinue not found');
code = code.replace(targetContinue, replaceContinue);

fs.writeFileSync('src/components/events/TeklozyHackathonRedesign.tsx', code);
console.log('Successfully updated registration modal and validation!');
