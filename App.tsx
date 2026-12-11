import React, { useCallback, useEffect, useState } from 'react';
import { Platform, SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { mydocApi } from './src/api/client';
import { BottomTabBar } from './src/components/BottomTabBar';
import { BranchPickerModal } from './src/components/BranchPickerModal';
import { BonusStubModal, PaymentStubModal, UziStubModal } from './src/components/StubModals';
import { SyncBanner } from './src/components/SyncBanner';
import { AuthScreen } from './src/screens/AuthScreen';
import { BookingScreen } from './src/screens/BookingScreen';
import { DoctorPatientsScreen } from './src/screens/DoctorPatientsScreen';
import { DoctorScheduleScreen } from './src/screens/DoctorScheduleScreen';
import { MedcardScreen } from './src/screens/MedcardScreen';
import { PatientHomeScreen } from './src/screens/PatientHomeScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { ProtocolEditorScreen } from './src/screens/ProtocolEditorScreen';
import { COLORS } from './src/theme/tokens';
import type {
  Appointment,
  ClinicBranch,
  DoctorProfile,
  DoctorTab,
  FiscalReceipt,
  PatientRecord,
  PatientTab,
  ProtocolRecord,
  UserRole,
} from './src/types/mydoc';

const DEFAULT_BRANCH: ClinicBranch = {
  id: 2,
  name: 'MD',
  shortName: 'Медицинский Центр MD',
  director: 'Аладинская Вера Владимировна',
  bin: '190140015870',
  label: 'Медицинский Центр MD',
};

const DEFAULT_PATIENT: PatientRecord = {
  id: 169123,
  fio: 'Петров Кирил Иванович',
  firstName: 'Кирил',
  dob: '01.01.2000',
  age: 26,
  gender: 'Муж.',
  iin: '888888895376',
  phone: '77777888888',
  branchId: 2,
};

const DEFAULT_DOCTOR: DoctorProfile = {
  id: 435,
  fullname: 'Аладинский Вячеслав',
  shortName: 'Аладинский В.',
  username: '79991234561',
  specialty: 'Врач УЗД',
  rating: '5.0',
  reviewCount: 18,
  initials: 'АВ',
  branchIds: [2, 19],
};

export default function App() {
  const [hydrated, setHydrated] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [role, setRole] = useState<UserRole>('patient');
  const [patientTab, setPatientTab] = useState<PatientTab>('home');
  const [medcardSubTab, setMedcardSubTab] = useState<'exams' | 'checks'>('exams');
  const [doctorTab, setDoctorTab] = useState<DoctorTab>('schedule');

  const [branches, setBranches] = useState<ClinicBranch[]>([DEFAULT_BRANCH]);
  const [activeBranchId, setActiveBranchId] = useState<number | string>(DEFAULT_BRANCH.id);
  const [branchModalOpen, setBranchModalOpen] = useState(false);

  const [activePatient, setActivePatient] = useState<PatientRecord>(DEFAULT_PATIENT);
  const [activeDoctor, setActiveDoctor] = useState<DoctorProfile>(DEFAULT_DOCTOR);

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loadingJournal, setLoadingJournal] = useState(false);

  const [apiProtocols, setApiProtocols] = useState<ProtocolRecord[]>([]);
  const [receipts, setReceipts] = useState<FiscalReceipt[]>([]);
  const [loadingMedcard, setLoadingMedcard] = useState(false);
  const [localProtocols, setLocalProtocols] = useState<ProtocolRecord[]>([]);
  const [protocolPatientId, setProtocolPatientId] = useState<number | string>(DEFAULT_PATIENT.id);

  // Agreed prototype interactive stubs
  const [uziStubOpen, setUziStubOpen] = useState(false);
  const [bonusStubOpen, setBonusStubOpen] = useState(false);
  const [paymentStub, setPaymentStub] = useState<{ open: boolean; amount: number; title: string }>({
    open: false,
    amount: 8500,
    title: 'Оплата услуг клиники',
  });

  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2800);
  }, []);

  const loadJournal = useCallback(async (branchId: number | string, patientId: number | string) => {
    setLoadingJournal(true);
    setAppointments([]);
    try {
      const list = await mydocApi.getPatientJournal(branchId, patientId);
      setAppointments(list);
    } finally {
      setLoadingJournal(false);
    }
  }, []);

  const loadMedcard = useCallback(async (branchId: number | string, patientId: number | string) => {
    setLoadingMedcard(true);
    setApiProtocols([]);
    setReceipts([]);
    try {
      const [seeing, payChecks] = await Promise.all([
        mydocApi.getPatientSeeing(patientId, branchId),
        mydocApi.getPatientPaymentsAndChecks(patientId, branchId),
      ]);
      setApiProtocols(seeing);
      setReceipts(payChecks);
    } finally {
      setLoadingMedcard(false);
    }
  }, []);

  // Restore persisted AsyncStorage session & local doctor protocols on launch
  useEffect(() => {
    let active = true;
    Promise.all([mydocApi.loadSession(), mydocApi.loadLocalProtocols()]).then(
      async ([session, savedProtocols]) => {
        if (!active) return;
        setLocalProtocols(savedProtocols);
        if (session) {
          const branchList = await mydocApi.getBranches();
          if (!active) return;
          setBranches(branchList.length > 0 ? branchList : [DEFAULT_BRANCH]);
          setActiveBranchId(session.activeBranchId ?? branchList[0]?.id ?? DEFAULT_BRANCH.id);
          if (session.patient) {
            setActivePatient(session.patient);
            setProtocolPatientId(session.patient.id);
          }
          if (session.doctor) setActiveDoctor(session.doctor);
          setRole(session.role);
          setIsAuthenticated(true);
          if (session.role === 'patient' && session.patient) {
            void loadJournal(session.activeBranchId, session.patient.id);
          }
        }
        setHydrated(true);
      }
    );
    return () => {
      active = false;
    };
  }, [loadJournal]);

  const activeBranch =
    branches.find((b) => String(b.id) === String(activeBranchId)) ?? branches[0] ?? DEFAULT_BRANCH;

  const persistSession = (
    nextRole: UserRole,
    nextBranchId: number | string,
    nextPatient: PatientRecord,
    nextDoctor: DoctorProfile
  ) => {
    void mydocApi.saveSession({
      role: nextRole,
      activeBranchId: nextBranchId,
      patient: nextPatient,
      doctor: nextDoctor,
    });
  };

  const handleLoginSuccess = async (payload: {
    role: UserRole;
    patient?: PatientRecord;
    doctor?: DoctorProfile;
    branches: ClinicBranch[];
  }) => {
    const nextBranches = payload.branches.length > 0 ? payload.branches : [DEFAULT_BRANCH];
    setBranches(nextBranches);

    const nextPatient = payload.patient ?? activePatient;
    const nextDoctor = payload.doctor ?? activeDoctor;
    if (payload.patient) {
      setActivePatient(payload.patient);
      setProtocolPatientId(payload.patient.id);
    }
    if (payload.doctor) setActiveDoctor(payload.doctor);

    const initialBranch =
      (payload.role === 'patient' && payload.patient?.branchId) ||
      (payload.role === 'doctor' && payload.doctor?.branchIds[0]) ||
      nextBranches[0].id;

    setActiveBranchId(initialBranch);
    setRole(payload.role);
    setPatientTab('home');
    setDoctorTab('schedule');
    setIsAuthenticated(true);
    persistSession(payload.role, initialBranch, nextPatient, nextDoctor);

    if (payload.role === 'patient') {
      await loadJournal(initialBranch, nextPatient.id);
    }
  };

  // Strict clinic branch_id isolation
  const handleSelectBranch = async (branchId: number | string) => {
    setActiveBranchId(branchId);
    persistSession(role, branchId, activePatient, activeDoctor);
    const br = branches.find((b) => String(b.id) === String(branchId));
    if (br) showToast(`Выбран филиал: ${br.label}`);

    if (role === 'patient') {
      setAppointments([]);
      setApiProtocols([]);
      setReceipts([]);
      if (patientTab === 'home') {
        await loadJournal(branchId, activePatient.id);
      } else if (patientTab === 'medcard') {
        await loadMedcard(branchId, activePatient.id);
      }
    }
  };

  const handleNavigatePatientTab = (tab: PatientTab, subTab?: 'exams' | 'checks') => {
    if (subTab) setMedcardSubTab(subTab);
    setPatientTab(tab);
    if (tab === 'home') {
      void loadJournal(activeBranch.id, activePatient.id);
    } else if (tab === 'medcard') {
      void loadMedcard(activeBranch.id, activePatient.id);
    }
  };

  const handleSwitchRole = async () => {
    if (role === 'patient') {
      const docs = await mydocApi.getDoctorsWithPositions();
      const nextDoc = docs[0] ?? activeDoctor;
      setActiveDoctor(nextDoc);
      const docBranch =
        nextDoc.branchIds.length > 0 && !nextDoc.branchIds.map(String).includes(String(activeBranchId))
          ? nextDoc.branchIds[0]
          : activeBranchId;
      setActiveBranchId(docBranch);
      setRole('doctor');
      setDoctorTab('schedule');
      persistSession('doctor', docBranch, activePatient, nextDoc);
      showToast(`Кабинет врача: ${nextDoc.shortName}`);
    } else {
      setRole('patient');
      setPatientTab('home');
      persistSession('patient', activeBranchId, activePatient, activeDoctor);
      showToast('Открыт кабинет пациента');
      await loadJournal(activeBranchId, activePatient.id);
    }
  };

  const handleLogout = async () => {
    await mydocApi.saveSession(null);
    setIsAuthenticated(false);
    setPatientTab('home');
    setDoctorTab('schedule');
    setAppointments([]);
    setApiProtocols([]);
    setReceipts([]);
  };

  const handleReschedule = async (apt: Appointment, day: string, timeFrom: string) => {
    const res = await mydocApi.rescheduleAppointment(apt.id, {
      day,
      time_from: timeFrom,
      master_id: apt.masterId,
      service_ids: apt.serviceIds,
    });
    if (!res.ok) {
      showToast(res.error || 'Не удалось перенести запись');
      return;
    }
    showToast(`Запись перенесена на ${day}, ${timeFrom}`);
    await loadJournal(activeBranch.id, activePatient.id);
  };

  const handleCancelAppointment = async (apt: Appointment) => {
    const res = await mydocApi.cancelAppointment(apt.id, activeBranch.id);
    if (!res.ok) {
      showToast(res.error || 'Не удалось отменить запись');
      return;
    }
    showToast('Запись отменена');
    await loadJournal(activeBranch.id, activePatient.id);
  };

  const handleSaveProtocol = async (prot: ProtocolRecord) => {
    const updated = [prot, ...localProtocols];
    setLocalProtocols(updated);
    await mydocApi.saveLocalProtocols(updated);
    showToast('Протокол сохранён в AsyncStorage');
  };

  const patientCombinedProtocols = [
    ...localProtocols.filter(
      (p) =>
        String(p.patientId) === String(activePatient.id) &&
        (p.branchId === undefined || String(p.branchId) === String(activeBranch.id))
    ),
    ...apiProtocols,
  ];

  return (
    <SafeAreaView style={styles.outerShell}>
      <View style={styles.mobileFrame}>
        <SyncBanner />

        {!hydrated ? (
          <View style={styles.splash}>
            <Text style={styles.splashText}>Загрузка MyDoc...</Text>
          </View>
        ) : !isAuthenticated ? (
          <AuthScreen onLoginSuccess={handleLoginSuccess} />
        ) : (
          <View style={styles.appContainer}>
            <View style={styles.screenBody}>
              {role === 'patient' ? (
                <>
                  {patientTab === 'home' && (
                    <PatientHomeScreen
                      patient={activePatient}
                      activeBranch={activeBranch}
                      appointments={appointments}
                      loadingJournal={loadingJournal}
                      onOpenBranchPicker={() => setBranchModalOpen(true)}
                      onNavigateTab={handleNavigatePatientTab}
                      onReschedule={handleReschedule}
                      onCancelAppointment={handleCancelAppointment}
                      onOpenUziStub={() => setUziStubOpen(true)}
                      onOpenBonusStub={() => setBonusStubOpen(true)}
                      onOpenPaymentStub={(amount, title) =>
                        setPaymentStub({ open: true, amount, title })
                      }
                    />
                  )}

                  {patientTab === 'booking' && (
                    <BookingScreen
                      patient={activePatient}
                      activeBranch={activeBranch}
                      onOpenBranchPicker={() => setBranchModalOpen(true)}
                      onBack={() => handleNavigatePatientTab('home')}
                      onBookingCreated={() => {
                        showToast('Запись подтверждена');
                        setTimeout(() => {
                          handleNavigatePatientTab('home');
                        }, 700);
                      }}
                      onOpenPaymentStub={(amount, title) =>
                        setPaymentStub({ open: true, amount, title })
                      }
                    />
                  )}

                  {patientTab === 'medcard' && (
                    <MedcardScreen
                      key={medcardSubTab}
                      activeBranch={activeBranch}
                      protocols={patientCombinedProtocols}
                      receipts={receipts}
                      loading={loadingMedcard}
                      initialSubTab={medcardSubTab}
                      onOpenBranchPicker={() => setBranchModalOpen(true)}
                      onOpenPaymentStub={(amount, title) =>
                        setPaymentStub({ open: true, amount, title })
                      }
                    />
                  )}

                  {patientTab === 'profile' && (
                    <ProfileScreen
                      role={role}
                      patient={activePatient}
                      doctor={activeDoctor}
                      branches={branches}
                      activeBranch={activeBranch}
                      onSelectBranch={(id) => void handleSelectBranch(id)}
                      onSwitchRole={() => void handleSwitchRole()}
                      onLogout={() => void handleLogout()}
                    />
                  )}
                </>
              ) : (
                <>
                  {doctorTab === 'schedule' && (
                    <DoctorScheduleScreen
                      doctor={activeDoctor}
                      branches={branches}
                      activeBranch={activeBranch}
                      onSelectBranch={(id) => void handleSelectBranch(id)}
                      onOpenPatientProtocol={(pid) => {
                        setProtocolPatientId(pid);
                        setDoctorTab('protocol');
                      }}
                    />
                  )}

                  {doctorTab === 'patients' && (
                    <DoctorPatientsScreen
                      localProtocols={localProtocols}
                      onSelectPatient={(pid) => {
                        setProtocolPatientId(pid);
                        setDoctorTab('protocol');
                      }}
                    />
                  )}

                  {doctorTab === 'protocol' && (
                    <ProtocolEditorScreen
                      patientId={protocolPatientId}
                      branchId={activeBranch.id}
                      doctorShortName={activeDoctor.shortName}
                      localProtocols={localProtocols}
                      onBack={() => setDoctorTab('schedule')}
                      onSaveProtocol={handleSaveProtocol}
                    />
                  )}

                  {doctorTab === 'profile' && (
                    <ProfileScreen
                      role={role}
                      patient={activePatient}
                      doctor={activeDoctor}
                      branches={branches}
                      activeBranch={activeBranch}
                      onSelectBranch={(id) => void handleSelectBranch(id)}
                      onSwitchRole={() => void handleSwitchRole()}
                      onLogout={() => void handleLogout()}
                    />
                  )}
                </>
              )}
            </View>

            <BottomTabBar
              role={role}
              patientTab={patientTab}
              doctorTab={doctorTab}
              onSelectPatientTab={(t) => handleNavigatePatientTab(t)}
              onSelectDoctorTab={setDoctorTab}
            />
          </View>
        )}

        <BranchPickerModal
          visible={branchModalOpen}
          branches={branches}
          activeBranchId={activeBranch.id}
          onSelect={(id) => void handleSelectBranch(id)}
          onClose={() => setBranchModalOpen(false)}
        />

        <UziStubModal visible={uziStubOpen} onClose={() => setUziStubOpen(false)} />
        <BonusStubModal visible={bonusStubOpen} onClose={() => setBonusStubOpen(false)} />
        <PaymentStubModal
          visible={paymentStub.open}
          amount={paymentStub.amount}
          title={paymentStub.title}
          onClose={() => setPaymentStub((p) => ({ ...p, open: false }))}
          onPaidSuccess={(method) => showToast(`Оплачено (${method}) — демо`)}
        />

        {Boolean(toast) && (
          <View style={styles.toast} pointerEvents="none">
            <Text style={styles.toastText}>{toast}</Text>
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  outerShell: {
    flex: 1,
    backgroundColor: Platform.OS === 'web' ? '#E2E8F0' : COLORS.bg,
    alignItems: 'center',
  },
  mobileFrame: {
    flex: 1,
    width: '100%',
    maxWidth: 480,
    backgroundColor: COLORS.bg,
    borderLeftWidth: Platform.OS === 'web' ? 1 : 0,
    borderRightWidth: Platform.OS === 'web' ? 1 : 0,
    borderColor: COLORS.border,
  },
  splash: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  splashText: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.tealDark,
  },
  appContainer: {
    flex: 1,
  },
  screenBody: {
    flex: 1,
  },
  toast: {
    position: 'absolute',
    top: 16,
    left: 20,
    right: 20,
    backgroundColor: COLORS.textPrimary,
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 10,
    alignItems: 'center',
    zIndex: 100,
  },
  toastText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.white,
    textAlign: 'center',
  },
});
