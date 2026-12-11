import { Link } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';

import { useAuth } from '@/features/auth/AuthProvider';
import { BackButton } from '@/components/BackButton';
import { getUserFacingError } from '@/lib/errors';
import {
  getAdminAuditLogs,
  getAdminListings,
  getAdminMetrics,
  getAdminReports,
  moderateListing,
  resolveReport,
  type AdminAuditLog,
  type AdminListing,
  type AdminMetrics,
  type AdminReport,
} from '@/features/admin/service';
import type { Database } from '@/types/database.types';

type ListingStatus = Database['public']['Enums']['listing_status'];
type FinalReportStatus = Extract<Database['public']['Enums']['report_status'], 'resolved' | 'dismissed'>;
type AdminAction =
  | {
      kind: 'report';
      id: string;
      status: FinalReportStatus;
      title: string;
    }
  | {
      kind: 'listing';
      id: string;
      status: Extract<ListingStatus, 'active' | 'paused' | 'removed'>;
      title: string;
    };

const listingStatusLabels: Record<ListingStatus, string> = {
  draft: 'Borrador',
  active: 'Activo',
  paused: 'Pausado',
  rented: 'Alquilado',
  removed: 'Retirado',
};

const reportStatusLabels: Record<FinalReportStatus, string> = {
  resolved: 'Resuelto',
  dismissed: 'Desestimado',
};

function formatDate(value: string) {
  return new Date(value).toLocaleString('es-ES', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export default function AdminDashboardScreen() {
  const { user, roles, loading: authLoading } = useAuth();
  const isAdmin = roles.includes('admin');
  const [metrics, setMetrics] = useState<AdminMetrics | null>(null);
  const [reports, setReports] = useState<AdminReport[]>([]);
  const [listings, setListings] = useState<AdminListing[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<AdminAction | null>(null);
  const [actionNote, setActionNote] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!user || !isAdmin) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setErrorMessage(null);
    try {
      const [nextMetrics, nextReports, nextListings, nextAuditLogs] = await Promise.all([
        getAdminMetrics(),
        getAdminReports(),
        getAdminListings(),
        getAdminAuditLogs(),
      ]);
      setMetrics(nextMetrics);
      setReports(nextReports);
      setListings(nextListings);
      setAuditLogs(nextAuditLogs);
    } catch (error) {
      setErrorMessage(getUserFacingError(error, 'No se pudieron cargar los datos de administración.'));
    } finally {
      setLoading(false);
    }
  }, [isAdmin, user]);

  useEffect(() => {
    if (authLoading) {
      return;
    }

    let active = true;
    queueMicrotask(() => {
      if (active && user && isAdmin) {
        void refresh();
      } else if (active) {
        setLoading(false);
      }
    });

    return () => {
      active = false;
    };
  }, [authLoading, isAdmin, refresh, user]);

  const submitAction = async () => {
    if (!pendingAction) {
      return;
    }

    setActionError(null);
    setSaving(true);
    try {
      if (pendingAction.kind === 'report') {
        await resolveReport(pendingAction.id, pendingAction.status, actionNote);
      } else {
        await moderateListing(pendingAction.id, pendingAction.status, actionNote);
      }
      setPendingAction(null);
      setActionNote('');
      await refresh();
    } catch (error) {
      setActionError(getUserFacingError(error, 'No se pudo completar la acción.'));
    } finally {
      setSaving(false);
    }
  };

  if (authLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-lloa-canvas">
        <ActivityIndicator color="#0D9488" />
      </View>
    );
  }

  if (!user) {
    return (
      <View className="flex-1 justify-center bg-lloa-canvas px-6">
        <View className="mx-auto w-full max-w-lg rounded-3xl bg-white p-6">
          <BackButton />
          <Text className="text-2xl font-bold text-lloa-navy">Acceso denegado</Text>
          <Text className="mt-3 leading-6 text-slate-600">
            Esta sección está reservada al equipo administrador. Inicia sesión con una cuenta
            autorizada para continuar. No se han cargado datos.
          </Text>
          <Link
            href="/(auth)/login"
            className="mt-6 rounded-2xl bg-lloa-teal px-5 py-4 text-center font-semibold text-white">
            Iniciar sesión
          </Link>
        </View>
      </View>
    );
  }

  if (!isAdmin) {
    return (
      <View className="flex-1 justify-center bg-lloa-canvas px-6">
        <View className="mx-auto w-full max-w-lg rounded-3xl bg-white p-6">
          <BackButton />
          <Text className="text-2xl font-bold text-lloa-navy">Acceso denegado</Text>
          <Text className="mt-3 leading-6 text-slate-600">
            Esta sección está reservada al equipo administrador. No se han cargado datos.
          </Text>
          <Link
            href="/(tabs)/account"
            className="mt-6 rounded-2xl border border-slate-200 px-5 py-4 text-center font-semibold text-lloa-navy">
            Volver a mi cuenta
          </Link>
        </View>
      </View>
    );
  }

  return (
    <ScrollView className="flex-1 bg-lloa-canvas">
      <View className="mx-auto w-full max-w-5xl px-5 pb-12 pt-8">
        <BackButton />
        <View className="flex-row items-center justify-between gap-3">
          <View>
            <Text className="text-3xl font-bold text-lloa-navy">Administración LSJ</Text>
            <Text className="mt-1 text-slate-600">Moderación y seguimiento de la beta.</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            className="rounded-xl border border-slate-200 bg-white px-4 py-3"
            onPress={() => void refresh()}>
            <Text className="font-semibold text-lloa-teal">Actualizar</Text>
          </Pressable>
        </View>

        {errorMessage ? (
          <View className="mt-5 rounded-2xl bg-red-50 p-4">
            <Text className="text-red-800">{errorMessage}</Text>
            <Pressable
              accessibilityRole="button"
              className="mt-3 self-start rounded-xl bg-red-700 px-4 py-2"
              onPress={() => void refresh()}>
              <Text className="font-semibold text-white">Reintentar</Text>
            </Pressable>
          </View>
        ) : null}

        {loading ? (
          <ActivityIndicator className="mt-10" color="#0D9488" />
        ) : (
          <>
            <Text className="mt-7 text-xl font-bold text-lloa-navy">Métricas generales</Text>
            <View className="mt-3 flex-row flex-wrap gap-3">
              {[
                { label: 'Usuarios registrados', value: metrics?.totalUsers ?? 0 },
                { label: 'Anuncios activos', value: metrics?.activeListings ?? 0 },
                { label: 'Consultas abiertas', value: metrics?.openInquiries ?? 0 },
                { label: 'Reportes pendientes', value: metrics?.pendingReports ?? 0 },
                { label: 'Interesados en patrocinio', value: metrics?.sponsorshipInterests ?? 0 },
              ].map(({ label, value }) => (
                <View key={label} className="min-w-[45%] flex-1 rounded-2xl bg-white p-4">
                  <Text className="text-2xl font-bold text-lloa-navy">{value}</Text>
                  <Text className="mt-1 text-sm text-slate-500">{label}</Text>
                </View>
              ))}
            </View>

            <Text className="mt-8 text-xl font-bold text-lloa-navy">Cola de reportes</Text>
            {reports.length ? (
              <View className="mt-3 gap-3">
                {reports.map((report) => (
                  <View key={report.id} className="rounded-2xl bg-white p-5">
                    <View className="flex-row flex-wrap items-center justify-between gap-2">
                      <Text className="font-semibold text-lloa-navy">
                        {report.reason} · {report.target_type}
                      </Text>
                      <Text className="text-xs text-slate-500">{formatDate(report.created_at)}</Text>
                    </View>
                    <Text className="mt-2 text-sm text-slate-600">
                      Reportado por {report.reporterName}
                    </Text>
                    {report.details ? (
                      <Text className="mt-2 leading-5 text-slate-700">{report.details}</Text>
                    ) : null}
                    <Text className="mt-2 text-xs text-slate-500">Referencia: {report.target_id}</Text>
                    <View className="mt-4 flex-row flex-wrap gap-2">
                      {(['resolved', 'dismissed'] as const).map((status) => (
                        <Pressable
                          key={status}
                          accessibilityRole="button"
                          className={`rounded-xl px-4 py-3 ${
                            status === 'resolved' ? 'bg-lloa-teal' : 'bg-slate-100'
                          }`}
                          onPress={() => {
                            setActionNote('');
                            setActionError(null);
                            setPendingAction({
                              kind: 'report',
                              id: report.id,
                              status,
                              title: `${reportStatusLabels[status]} · ${report.reason}`,
                            });
                          }}>
                          <Text
                            className={
                              status === 'resolved'
                                ? 'font-semibold text-white'
                                : 'font-semibold text-lloa-navy'
                            }>
                            {reportStatusLabels[status]}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                  </View>
                ))}
              </View>
            ) : (
              <Text className="mt-3 rounded-2xl bg-white p-5 text-slate-600">
                No hay reportes pendientes.
              </Text>
            )}

            <Text className="mt-8 text-xl font-bold text-lloa-navy">Moderación de anuncios</Text>
            {listings.length ? (
              <View className="mt-3 gap-3">
                {listings.map((listing) => (
                  <View key={listing.id} className="rounded-2xl bg-white p-5">
                    <View className="flex-row flex-wrap items-start justify-between gap-2">
                      <View className="flex-1">
                        <Text className="font-semibold text-lloa-navy">{listing.title}</Text>
                        <Text className="mt-1 text-sm text-slate-500">
                          {listing.ownerName} · {listing.zone ?? listing.city}
                        </Text>
                      </View>
                      <Text className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
                        {listingStatusLabels[listing.status]}
                      </Text>
                    </View>
                    <View className="mt-4 flex-row flex-wrap gap-2">
                      {listing.status === 'active' ? (
                        <Pressable
                          accessibilityRole="button"
                          className="rounded-xl bg-amber-100 px-4 py-3"
                          onPress={() => {
                            setActionNote('');
                            setActionError(null);
                            setPendingAction({
                              kind: 'listing',
                              id: listing.id,
                              status: 'paused',
                              title: 'Pausar anuncio',
                            });
                          }}>
                          <Text className="font-semibold text-amber-900">Pausar</Text>
                        </Pressable>
                      ) : (
                        <Pressable
                          accessibilityRole="button"
                          className="rounded-xl bg-teal-50 px-4 py-3"
                          onPress={() => {
                            setActionNote('');
                            setActionError(null);
                            setPendingAction({
                              kind: 'listing',
                              id: listing.id,
                              status: 'active',
                              title: 'Reactivar anuncio',
                            });
                          }}>
                          <Text className="font-semibold text-teal-800">Reactivar</Text>
                        </Pressable>
                      )}
                      <Pressable
                        accessibilityRole="button"
                        className="rounded-xl bg-red-50 px-4 py-3"
                        onPress={() => {
                          setActionNote('');
                          setActionError(null);
                          setPendingAction({
                            kind: 'listing',
                            id: listing.id,
                            status: 'removed',
                            title: 'Retirar anuncio',
                          });
                        }}>
                        <Text className="font-semibold text-red-800">Retirar</Text>
                      </Pressable>
                    </View>
                  </View>
                ))}
              </View>
            ) : (
              <Text className="mt-3 rounded-2xl bg-white p-5 text-slate-600">
                No hay anuncios para moderar.
              </Text>
            )}

            <Text className="mt-8 text-xl font-bold text-lloa-navy">Historial de auditoría</Text>
            {auditLogs.length ? (
              <View className="mt-3 gap-3">
                {auditLogs.map((entry) => (
                  <View key={entry.id} className="rounded-2xl bg-white p-4">
                    <View className="flex-row flex-wrap items-center justify-between gap-2">
                      <Text className="font-semibold text-lloa-navy">{entry.action}</Text>
                      <Text className="text-xs text-slate-500">{formatDate(entry.created_at)}</Text>
                    </View>
                    <Text className="mt-1 text-sm text-slate-600">
                      {entry.actorName} · {entry.target_type} · {entry.target_id}
                    </Text>
                    <Text className="mt-2 leading-5 text-slate-700">{entry.reason}</Text>
                  </View>
                ))}
              </View>
            ) : (
              <Text className="mt-3 rounded-2xl bg-white p-5 text-slate-600">
                Las acciones administrativas aparecerán aquí.
              </Text>
            )}
          </>
        )}
      </View>

      <Modal
        animationType="fade"
        onRequestClose={() => setPendingAction(null)}
        transparent
        visible={pendingAction !== null}>
        <View className="flex-1 justify-center bg-black/40 px-5">
          <View className="mx-auto w-full max-w-lg rounded-3xl bg-white p-6">
            <Text className="text-xl font-bold text-lloa-navy">
              {pendingAction?.title ?? 'Confirmar acción'}
            </Text>
            <Text className="mt-2 leading-6 text-slate-600">
              Añade una nota obligatoria para el historial de auditoría.
            </Text>
            <TextInput
              accessibilityLabel="Motivo obligatorio"
              className="mt-4 min-h-28 rounded-xl border border-slate-200 px-4 py-3 text-slate-900"
              maxLength={1000}
              multiline
              onChangeText={setActionNote}
              placeholder="Escribe el motivo (mínimo 5 caracteres)"
              textAlignVertical="top"
              value={actionNote}
            />
            {actionError ? <Text className="mt-2 text-sm text-red-700">{actionError}</Text> : null}
            <Pressable
              accessibilityRole="button"
              className="mt-5 min-h-12 items-center justify-center rounded-2xl bg-lloa-teal px-5 py-3"
              disabled={saving}
              onPress={() => void submitAction()}>
              {saving ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text className="font-semibold text-white">Confirmar</Text>
              )}
            </Pressable>
            <Pressable
              accessibilityRole="button"
              className="mt-2 rounded-2xl border border-slate-200 px-5 py-3"
              disabled={saving}
              onPress={() => setPendingAction(null)}>
              <Text className="text-center font-medium text-lloa-navy">Cancelar</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}
