export const PERMISSIONS = {
  'members.view': 'Üye listesini ve üye kartlarını görüntüleme',
  'members.sensitive': 'Hassas bilgileri görme (TC, sağlık, ilaç/alerji, acil durum kişisi)',
  'members.edit': 'Üye ekleme / düzenleme',
  'members.import': "Excel'den toplu üye aktarma",
  'members.delete': 'Üye kaydını kalıcı silme',
  'trainings.manage': 'Eğitim kataloğu ve üyelerin eğitimlerini yönetme',
  'documents.view': 'Üye belgelerini, sözleşme ve feragatnameleri görüntüleme',
  'documents.manage': 'Belge yükleme / silme, sözleşme ve feragatname kaydı',
  'accounts.manage': 'Üyelere giriş bilgisi tanımlama, şifre sıfırlama',
  'attendance.manage': 'Toplantı yoklaması ve katılım istatistikleri',
  'events.manage': 'Etkinlik takvimi ve etkinlik katılım listeleri',
  'notify.send': 'Anlık bildirim gönderme',
  'announcements.manage': 'Duyuru yayınlama ve okunma takibi',
  'callout.send': 'Acil çağrı başlatma ve yanıtları izleme',
  'operations.manage': 'Görev / operasyon kaydı tutma',
  'inventory.manage': 'Malzeme envanteri ve zimmet',
  'vehicles.manage': 'Araç takibi',
  'dues.manage': 'Aidat takibi',
  'roles.manage': 'Rol ve yetki tanımlama, rol atama',
  'audit.view': 'İşlem kayıtlarını görüntüleme',
  'export': 'Dışa aktarma (CSV)',
} as const;

export type Perm = keyof typeof PERMISSIONS;
export const ALL_PERMS = Object.keys(PERMISSIONS) as Perm[];

export const DEFAULT_ROLES: { name: string; description: string; perms: Perm[]; system?: boolean }[] = [
  { name: 'Sistem Yöneticisi', description: 'Tam yetki. Bu rol kısıtlanamaz ve silinemez.', perms: ALL_PERMS, system: true },
  { name: 'Sosyal Medya', description: 'Panel yönetimi: tüm yetkiler, yoklama, bildirim, duyuru', perms: ALL_PERMS },
  {
    name: 'Dernek Başkanı',
    description: 'Tüm bilgileri görüntüler; acil çağrı, duyuru, görev ve aidat yönetir',
    perms: ['members.view', 'members.sensitive', 'documents.view', 'audit.view', 'export', 'callout.send', 'announcements.manage', 'operations.manage', 'dues.manage', 'events.manage'],
  },
  {
    name: 'Eğitim Birimi',
    description: 'Üye bilgileri, eğitimler, belgeler; üyelere giriş bilgisi tanımlar',
    perms: ['members.view', 'members.sensitive', 'members.edit', 'members.import', 'trainings.manage', 'documents.view', 'documents.manage', 'accounts.manage', 'events.manage', 'operations.manage', 'export'],
  },
  {
    name: 'Lojistik',
    description: 'Malzeme, araç ve operasyon hazırlığı; sağlık bilgilerini görür',
    perms: ['members.view', 'members.sensitive', 'inventory.manage', 'vehicles.manage', 'callout.send', 'operations.manage'],
  },
];
