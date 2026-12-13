/* SI-ABSEN · backend Google Apps Script
   1. Buat Google Sheets baru > Ekstensi > Apps Script > tempel kode ini.
   2. Jalankan fungsi setup() sekali (izinkan akses).
   3. Isi sheet Pengaturan dan Akun. Data siswa: File > Impor > DATA_SISWA_SI-ABSEN (Sisipkan sheet baru)
      sehingga ada sheet Siswa. Data guru & tendik: impor DATA_GURU_SI-ABSEN sehingga ada sheet Guru.
   4. Terapkan > Deployment baru > Aplikasi web (Jalankan sebagai: Saya, Akses: Siapa saja).
   5. Salin URL /exec ke konstanta API di main.js.
   Setelah memperbarui kode, jalankan setup() lagi: hanya lembar yang belum ada yang dibuat. */
const SS=SpreadsheetApp.getActive(),TZ='Asia/Makassar';
const sh=n=>SS.getSheetByName(n);
const out=o=>ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
const hari=()=>Utilities.formatDate(new Date(),TZ,'yyyy-MM-dd');

function setup(){
  const buat=(n,h,isi)=>{let s=sh(n);if(!s){s=SS.insertSheet(n);s.appendRow(h);(isi||[]).forEach(r=>s.appendRow(r))}};
  buat('Pengaturan',['Kunci','Nilai'],[
    ['mode','luring'],['lat',-5.1477],['lng',119.4327],['radius',150],
    ['jam_masuk',"'07:15"],['jam_masuk_Guru',"'07:00"],['toleransi',5],['wajib_foto','ya'],['poin_telat',2],['periode',60]]);
  buat('Guru',['No','Nama','Jabatan','Peran','Status','Keterangan']);
  buat('Siswa',['No','NIS','Nama','L/P','Tingkat','Kelas','Keterangan']);
  buat('Akun',['Nama pengguna','Kata sandi','Nama tampil','Peran'],[['admin','gantiSandiIni','Admin Absensi','admin']]);
  buat('Wajah',HW);
  if(sh('Hadir')&&!sh('Hadir Guru'))sh('Hadir').setName('Hadir Lama (uji coba)');
  lembar('Hadir Siswa',HS);lembar('Hadir Guru',HG);
  lembar('Hadir Kegiatan Siswa',HKS);lembar('Hadir Kegiatan Guru',HKG);
  if(!sh('Kegiatan')){
    const s=lembar('Kegiatan',HK),t=x=>"'"+x;
    const up=(nama,tgl)=>['UPC-'+tgl.slice(0,7).replace('-','')+tgl.slice(8),nama,'Upacara','Guru','',t(tgl),t('07:00'),t('07:15'),t('09:00'),'ya'];
    [['DHUHA','Shalat Dhuha','Ibadah','Siswa','','',t('07:00'),t('07:30'),t('08:00'),'ya'],
     up('Upacara Hari Amal Bakti Kementerian Agama','2027-01-03'),up('Upacara Hari Pendidikan Nasional','2027-05-02'),
     up('Upacara Hari Kebangkitan Nasional','2027-05-20'),up('Upacara Hari Lahir Pancasila','2027-06-01'),
     up('Upacara HUT Kemerdekaan RI','2027-08-17'),up('Upacara Hari Kesaktian Pancasila','2027-10-01'),
     up('Upacara Hari Santri','2027-10-22'),up('Upacara Hari Sumpah Pemuda','2027-10-28'),
     up('Upacara Hari Pahlawan','2027-11-10'),up('Upacara Hari Guru Nasional','2027-11-25'),
     ['RPT-WK','Rapat Wali Kelas','Rapat','Guru','Wali Kelas','',t('13:30'),t('13:45'),t('16:00'),'tidak'],
     ['RPT-KS','Rapat Kinerja Bagian Kesiswaan','Rapat','Guru','Kesiswaan','',t('13:30'),t('13:45'),t('16:00'),'tidak']
    ].forEach(r=>s.appendRow(r));
    s.setColumnWidth(2,300);
  }
}
function cfg(){const o={};sh('Pengaturan').getDataRange().getValues().slice(1).forEach(r=>o[String(r[0]).trim()]=r[1]);return o}
function rahasia(){const p=PropertiesService.getScriptProperties();let s=p.getProperty('S');if(!s){s=Utilities.getUuid();p.setProperty('S',s)}return s}
const tok=slot=>Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(String(slot),rahasia())).slice(0,16);
function tokenSah(t,p,kid){const n=Math.floor(Date.now()/1000/p);return [0,1,2].some(i=>t===tok((n-i)+(kid?'|'+kid:'')))}
function sesiInfo(s){
  const v=s?CacheService.getScriptCache().get('s_'+s):null;if(!v)return null;
  try{return JSON.parse(v)}catch(e){return{nama:v,peran:'petugas'}}
}
const sesiNama=s=>{const i=sesiInfo(s);return i?i.nama:null};
const sesiAdmin=s=>{const i=sesiInfo(s);return !!i&&i.peran==='admin'};
function keMenit(v){if(v instanceof Date)v=Utilities.formatDate(v,TZ,'HH:mm');const m=String(v).replace("'",'').split(':');return Number(m[0])*60+Number(m[1]||0)}
function jarak(a,b,c,d){const R=6371000,r=x=>x*Math.PI/180,x=Math.sin(r(c-a)/2)**2+Math.cos(r(a))*Math.cos(r(c))*Math.sin(r(d-b)/2)**2;return 2*R*Math.asin(Math.sqrt(x))}

const HS=['No','Tanggal','Jam','NIS','Nama','L/P','Kelas','Status','Telat (menit)','Poin','Mode','Jarak (m)','Perangkat','Petugas','Foto','Kecocokan wajah','Verifikasi'];
const HG=['No','Tanggal','Jam','Peran','Jabatan','Nama','Status','Telat (menit)','Poin','Mode','Jarak (m)','Perangkat','Petugas','Foto','Kecocokan wajah','Verifikasi'];
const HKS=['No','ID Kegiatan','Kegiatan'].concat(HS.slice(1)),HKG=['No','ID Kegiatan','Kegiatan'].concat(HG.slice(1));
const HK=['ID','Nama kegiatan','Jenis','Untuk (Siswa/Guru/Semua)','Khusus (opsional)','Tanggal (kosong = setiap hari)','Mulai','Batas tepat waktu','Tutup','Aktif'];
/* nama lembar: [header, geseran kolom, nomor kolom Verifikasi] */
const LEMBAR={'Hadir Siswa':[HS,0,17],'Hadir Guru':[HG,0,16],'Hadir Kegiatan Siswa':[HKS,2,19],'Hadir Kegiatan Guru':[HKG,2,18]};
const HW=['Peran','Kelas/Jabatan','Nama','Foto acuan','Deskriptor','Diperbarui','Oleh'];
function lembar(n,h){
  let s=sh(n);
  if(!s){s=SS.insertSheet(n);s.appendRow(h);s.setFrozenRows(1);s.getRange(1,1,1,h.length).setFontWeight('bold').setBackground('#0c4a24').setFontColor('#ffffff')}
  return s;
}
/* Siswa dibaca dari sheet Siswa (No, NIS, Nama, L/P, Tingkat, Kelas, Keterangan);
   guru dan tendik dari sheet Guru (No, Nama, Jabatan, Peran, Status, Keterangan) */
function peserta(){
  const a=[],s=sh('Siswa'),g=sh('Guru');
  if(s)s.getDataRange().getValues().slice(1).forEach(r=>{
    if(r[2]&&r[5])a.push({peran:'Siswa',kelas:String(r[5]).trim(),nama:String(r[2]).trim(),nis:String(r[1]).trim(),lp:String(r[3]||'').trim()})});
  if(g)g.getDataRange().getValues().slice(1).forEach(r=>{
    if(r[1])a.push({peran:String(r[3]||'Guru').trim(),kelas:String(r[2]||'Guru').trim(),nama:String(r[1]).trim(),tugas:String(r[5]||'').trim()})});
  return a;
}
/* ===== KEGIATAN (Shalat Dhuha, upacara hari besar, rapat, dll.) ===== */
const tglStr=v=>v instanceof Date?Utilities.formatDate(v,TZ,'yyyy-MM-dd'):String(v||'').replace("'",'').trim();
const jamStr=v=>v instanceof Date?Utilities.formatDate(v,TZ,'HH:mm'):String(v||'').replace("'",'').trim();
function daftarKegiatan(){
  const s=sh('Kegiatan');if(!s)return[];
  return s.getDataRange().getValues().slice(1).filter(r=>r[0]&&r[1]).map(r=>({id:String(r[0]).trim(),nama:String(r[1]).trim(),jenis:String(r[2]||''),
    untuk:String(r[3]||'Semua').trim(),khusus:String(r[4]||'').trim(),tanggal:tglStr(r[5]),mulai:jamStr(r[6]),batas:jamStr(r[7]),tutup:jamStr(r[8]),
    aktif:String(r[9]||'ya').trim().toLowerCase()!=='tidak'}));
}
function kegiatanHariIni(){const h=hari();return daftarKegiatan().filter(k=>k.aktif&&(!k.tanggal||k.tanggal===h))}
const cariKeg=id=>id?kegiatanHariIni().find(k=>k.id===id)||null:null;
/* apakah seseorang termasuk peserta kegiatan k */
function ikut(p,k){
  if(!k)return true;
  const sis=p.peran==='Siswa',u=k.untuk.toLowerCase();
  if((u==='siswa'&&!sis)||(u==='guru'&&sis))return false;
  if(!k.khusus)return true;
  const kl=p.kelas.toLowerCase();
  return k.khusus.toLowerCase().split(',').map(x=>x.trim()).filter(Boolean).some(t=>sis
    ?(kl===t||kl.startsWith(t+'.')||kl.startsWith(t+' '))
    :(kl.includes(t)||(p.tugas||'').toLowerCase().includes(t)));
}
function kategori(k){
  const m={};
  peserta().filter(p=>ikut(p,k)).forEach(p=>{
    const g=m[p.peran]=m[p.peran]||{nama:p.peran,instansi:[],daftar:{}};
    if(!g.daftar[p.kelas]){g.daftar[p.kelas]={nama:[]};g.instansi.push(p.kelas)}
    g.daftar[p.kelas].nama.push(p.nama);
  });
  return Object.values(m);
}
/* k: kosong = absen harian, objek kegiatan = kegiatan itu, '*' = semuanya */
function hadirHariIni(k){
  const h=hari(),a=[];
  const ns=k==='*'?Object.keys(LEMBAR):k?['Hadir Kegiatan Siswa','Hadir Kegiatan Guru']:['Hadir Siswa','Hadir Guru'];
  ns.forEach(n=>{
    const s=sh(n),o=LEMBAR[n][1],sis=/Siswa$/.test(n);if(!s)return;
    s.getDataRange().getValues().slice(1).forEach((r,i)=>{
      const g=j=>r[j+o];
      if(String(g(1))!==h)return;
      if(k!=='*'&&(o?String(r[1]):'')!==(k?k.id:''))return;
      const x=sis?{jam:String(g(2)),kategori:'Siswa',instansi:String(g(6)),nama:String(g(4)),status:String(g(7)),device:String(g(12)),f:14}
                 :{jam:String(g(2)),kategori:String(g(3)),instansi:String(g(4)),nama:String(g(5)),status:String(g(6)),device:String(g(11)),f:13};
      a.push(Object.assign(x,{kegiatan:o?String(r[2]):'Absen harian',lembar:n,baris:i+2,foto:fid(g(x.f)),cocok:String(g(x.f+1)||''),verif:String(g(x.f+2)||'')}));
    });
  });
  a.sort((x,y)=>x.jam<y.jam?-1:x.jam>y.jam?1:0);
  a.forEach((x,i)=>x.no=i+1);
  return a;
}

function doGet(e){
  const a=e.parameter.action;
  if(a==='config'){
    const c=cfg(),k=cariKeg(e.parameter.k);
    if(e.parameter.k&&!k)return out({ok:false,message:'Kegiatan ini tidak aktif hari ini.'});
    return out({ok:true,kategori:kategori(k),mode:String(c.mode||'luring'),foto:wajibFoto(c),kegiatan:k?k.nama:''});
  }
  if(a==='kegiatan'){
    if(!sesiNama(e.parameter.sesi))return out({ok:false,status:'sesi'});
    const h=hari();
    return out({ok:true,kegiatan:kegiatanHariIni().map(k=>({id:k.id,nama:k.nama,untuk:k.untuk,mulai:k.mulai,tutup:k.tutup})),
      mendatang:daftarKegiatan().filter(k=>k.aktif&&k.tanggal>h).sort((a,b)=>a.tanggal<b.tanggal?-1:1).slice(0,8).map(k=>({nama:k.nama,tanggal:k.tanggal,untuk:k.untuk}))});
  }
  if(a==='layar'){
    if(!sesiNama(e.parameter.sesi))return out({ok:false,status:'sesi'});
    const k=cariKeg(e.parameter.k);
    if(e.parameter.k&&!k)return out({ok:false,message:'Kegiatan tidak aktif hari ini'});
    const p=Number(cfg().periode||60),now=Date.now()/1000,n=Math.floor(now/p),h=hadirHariIni(k);
    const rekap=[];
    kategori(k).forEach(k=>k.instansi.forEach(i=>rekap.push({nama:k.nama+' '+i,kuota:k.daftar[i].nama.length,
      hadir:h.filter(x=>x.kategori===k.nama&&x.instansi===i).length})));
    return out({ok:true,kegiatan:k?k.nama:'',token:tok(n+(k?'|'+k.id:'')),sisa:Math.ceil((n+1)*p-now),periode:p,total:h.length,
      telat:h.filter(x=>x.status==='Terlambat').length,kategori:rekap,
      hadir:h.reverse().slice(0,14).map(x=>({no:x.no,nama:x.nama,kategori:x.kategori,instansi:x.instansi,jam:x.jam,status:x.status}))});
  }
  if(a==='wajah'||a==='foto'){
    if(!sesiNama(e.parameter.sesi))return out({ok:false,status:'sesi'});
    if(!sesiAdmin(e.parameter.sesi))return out({ok:false,message:'Halaman ini khusus admin.'});
    if(a==='foto'){const f=DriveApp.getFileById(e.parameter.id);return out({ok:true,data:'data:'+f.getMimeType()+';base64,'+Utilities.base64Encode(f.getBlob().getBytes())})}
    const w=dataWajah(),c=cfg();
    return out({ok:true,kategori:kategori(),ambang:Number(c.ambang_wajah||0.5),
      acuan:w.map(x=>({kunci:x.peran+'|'+x.kelas+'|'+x.nama,id:x.id})),
      hadir:hadirHariIni('*').reverse().map(x=>{const r=w.find(y=>y.peran===x.kategori&&y.kelas===x.instansi&&y.nama===x.nama);
        return{nama:x.nama,kegiatan:x.kegiatan,kategori:x.kategori,instansi:x.instansi,jam:x.jam,foto:x.foto,acuan:r?r.id:'',cocok:x.cocok,verif:x.verif,lembar:x.lembar,baris:x.baris}})});
  }
  return out({ok:false,message:'Aksi tidak dikenal'});
}

function doPost(e){
  const b=JSON.parse(e.postData.contents);
  if(b.aksi==='login')return out(login(b));
  if(b.aksi==='acuan'||b.aksi==='verif'){
    if(!sesiNama(b.sesi))return out({status:'sesi'});
    if(!sesiAdmin(b.sesi))return out({ok:false,message:'Khusus admin.'});
  }
  const lock=LockService.getScriptLock();lock.waitLock(20000);
  try{return out(b.aksi==='acuan'?simpanAcuan(b):b.aksi==='verif'?verifikasi(b):absen(b))}finally{lock.releaseLock()}
}
function login(b){
  const r=sh('Akun').getDataRange().getValues().slice(1).find(x=>String(x[0]).trim()===b.user&&String(x[1])===b.pass);
  if(!r)return{ok:false,message:'Nama pengguna atau kata sandi salah'};
  const s=Utilities.getUuid(),ttl=21600,nama=String(r[2]||r[0]),peran=String(r[3]||'petugas').trim().toLowerCase();
  CacheService.getScriptCache().put('s_'+s,JSON.stringify({nama,peran}),ttl);
  return{ok:true,sesi:s,nama,peran,exp:Math.floor(Date.now()/1000)+ttl};
}
function absen(b){
  const c=cfg(),petugas=sesiNama(b.sesi);
  if(b.sesi&&!petugas)return{status:'sesi'};
  const k=cariKeg(b.k);
  if(b.k&&!k)return{status:'error',message:'Kegiatan ini tidak aktif hari ini.'};
  if(!petugas&&!tokenSah(b.token,Number(c.periode||60),k&&k.id))return{status:'error',message:'Kode QR sudah kedaluwarsa. Scan ulang kode di layar.'};
  const sekarang=Utilities.formatDate(new Date(),TZ,'HH:mm');
  if(k&&!petugas&&k.tutup&&keMenit(sekarang)>keMenit(k.tutup))return{status:'error',message:'Absen '+k.nama+' sudah ditutup pukul '+k.tutup+'.'};
  const org=peserta().find(p=>p.peran===b.kategori&&p.kelas===b.instansi&&p.nama===b.nama&&ikut(p,k));
  if(!org)return{status:'error',message:k?'Nama tidak termasuk peserta '+k.nama+'.':'Nama tidak terdaftar di kelas/bagian ini.'};
  const h=hadirHariIni(k),ada=h.find(x=>x.kategori===b.kategori&&x.instansi===b.instansi&&x.nama===b.nama);
  if(ada)return{status:'duplicate',nama:ada.nama,jam:ada.jam,ket:ada.status};
  if(!petugas&&h.some(x=>x.device===b.device))return{status:'error',message:'HP ini sudah dipakai absen hari ini. Satu HP untuk satu orang.'};
  const mode=petugas?'manual':String(c.mode||'luring');let m='';
  if(mode==='luring'){
    if(b.lat==null)return{status:'error',message:'Lokasi tidak terbaca. Izinkan akses lokasi.'};
    m=Math.round(jarak(Number(c.lat),Number(c.lng),b.lat,b.lng));
    if(m>Number(c.radius||150))return{status:'error',message:'Anda berada '+m+' m dari madrasah. Absen hanya bisa di area madrasah.'};
  }
  if(!petugas&&wajibFoto(c)&&!b.foto)return{status:'error',message:'Foto wajah wajib diambil.'};
  if(b.foto&&String(b.foto).length>1500000)return{status:'error',message:'Ukuran foto terlalu besar. Ulangi foto.'};
  const cocok=cocokkan(b,c);
  if(!petugas&&/^Tidak cocok/.test(cocok)&&String(c.tolak_wajah_beda||'tidak').toLowerCase()==='ya')
    return{status:'error',message:'Wajah tidak cocok dengan foto acuan. Ulangi foto atau hubungi petugas.'};
  const jam=Utilities.formatDate(new Date(),TZ,'HH:mm');
  const foto=b.foto?simpanFoto(b.foto,jam,b):'';
  const acuanJam=k?(k.batas||k.mulai):(c['jam_masuk_'+b.kategori]||c.jam_masuk||'07:15');
  const telat=acuanJam?Math.max(0,keMenit(jam)-keMenit(acuanJam)):0;
  const lewat=telat>(k?0:Number(c.toleransi||0)),status=lewat?'Terlambat':'Tepat waktu',poin=lewat&&!k?Number(c.poin_telat||0):0,dev=petugas?'':b.device;
  const sis=b.kategori==='Siswa';
  const isi=sis?["'"+hari(),"'"+jam,"'"+org.nis,b.nama,org.lp,b.instansi,status,telat,poin,mode,m,dev,petugas||'',foto,cocok,'']
               :["'"+hari(),"'"+jam,b.kategori,b.instansi,b.nama,status,telat,poin,mode,m,dev,petugas||'',foto,cocok,''];
  const n=(k?'Hadir Kegiatan ':'Hadir ')+(sis?'Siswa':'Guru'),s=lembar(n,LEMBAR[n][0]);
  s.appendRow([s.getLastRow()].concat(k?[k.id,k.nama]:[],isi));
  return{status:'success',nama:b.nama,jam,ket:lewat?'Terlambat '+telat+' menit':'Tepat waktu'};
}

/* ===== FOTO WAJAH ===== */
const wajibFoto=c=>String(c.wajib_foto||'ya').toLowerCase()!=='tidak';
function folderNama(p,n){const it=p.getFoldersByName(n);return it.hasNext()?it.next():p.createFolder(n)}
function simpanFoto(data,jam,b){
  const m=String(data).match(/^data:image\/jpeg;base64,(.+)$/);if(!m)return '';
  const nama=(jam.replace(':','')+'_'+b.kategori+'_'+b.instansi+'_'+b.nama).replace(/[\\/:*?"<>|]/g,'-')+'.jpg';
  const folder=folderNama(folderNama(DriveApp.getRootFolder(),'Foto Absensi SI-ABSEN'),hari());
  return folder.createFile(Utilities.newBlob(Utilities.base64Decode(m[1]),'image/jpeg',nama)).getUrl();
}
/* Jalankan SEKALI bila setup() sudah pernah dijalankan sebelum ada fitur foto */
function pasangFoto(){
  const p=sh('Pengaturan'),h=sh('Hadir Guru')||lembar('Hadir Guru',HG);lembar('Hadir Siswa',HS);
  if(!p.getDataRange().getValues().some(r=>r[0]==='wajib_foto'))p.appendRow(['wajib_foto','ya']);
  if(h.getRange(1,14).getValue()!=='Foto')h.getRange(1,14).setValue('Foto');
  folderNama(DriveApp.getRootFolder(),'Foto Absensi SI-ABSEN');
}

/* ===== PENCOCOKAN WAJAH (khusus admin) ===== */
const fid=u=>(String(u||'').match(/[-\w]{25,}/)||[''])[0];
function dataWajah(){
  const s=sh('Wajah');if(!s)return[];
  return s.getDataRange().getValues().slice(1).map((r,i)=>({baris:i+2,peran:String(r[0]),kelas:String(r[1]),nama:String(r[2]),id:fid(r[3]),
    desk:(()=>{try{return JSON.parse(r[4])}catch(e){return null}})()})).filter(x=>x.nama);
}
function jarakDesk(a,b){let t=0;for(let i=0;i<128;i++)t+=(a[i]-b[i])**2;return Math.sqrt(t)}
function deskSah(d){return Array.isArray(d)&&d.length===128&&d.every(v=>typeof v==='number'&&isFinite(v))}
function cocokkan(b,c){
  if(!b.foto)return '';
  if(!deskSah(b.desk))return 'Belum diperiksa';
  const w=dataWajah().find(x=>x.peran===b.kategori&&x.kelas===b.instansi&&x.nama===b.nama);
  if(!w||!deskSah(w.desk))return 'Belum ada acuan';
  const d=jarakDesk(b.desk,w.desk);
  return (d<=Number(c.ambang_wajah||0.5)?'Cocok':'Tidak cocok')+' ('+d.toFixed(2)+')';
}
function simpanAcuan(b){
  if(!peserta().some(p=>p.peran===b.kategori&&p.kelas===b.instansi&&p.nama===b.nama))return{ok:false,message:'Nama tidak terdaftar.'};
  if(!deskSah(b.desk))return{ok:false,message:'Wajah tidak terdeteksi pada foto.'};
  const m=String(b.foto||'').match(/^data:image\/jpeg;base64,(.+)$/);if(!m)return{ok:false,message:'Foto tidak valid.'};
  const s=lembar('Wajah',HW),lama=dataWajah().find(x=>x.peran===b.kategori&&x.kelas===b.instansi&&x.nama===b.nama);
  const folder=folderNama(folderNama(DriveApp.getRootFolder(),'Wajah Acuan SI-ABSEN'),b.kategori);
  const nm=(b.kategori+'_'+b.instansi+'_'+b.nama).replace(/[\\/:*?"<>|]/g,'-')+'.jpg';
  const f=folder.createFile(Utilities.newBlob(Utilities.base64Decode(m[1]),'image/jpeg',nm));
  const baris=[b.kategori,b.instansi,b.nama,f.getUrl(),JSON.stringify(b.desk),Utilities.formatDate(new Date(),TZ,'yyyy-MM-dd HH:mm'),sesiNama(b.sesi)];
  if(lama){try{DriveApp.getFileById(lama.id).setTrashed(true)}catch(e){}s.getRange(lama.baris,1,1,7).setValues([baris])}
  else s.appendRow(baris);
  return{ok:true,id:f.getId()};
}
function verifikasi(b){
  const L=LEMBAR[b.lembar];
  if(!L||['Sah','Ditolak',''].indexOf(b.nilai)<0)return{ok:false,message:'Data tidak valid.'};
  sh(b.lembar).getRange(Number(b.baris),L[2]).setValue(b.nilai?b.nilai+' · '+sesiNama(b.sesi):'');
  return{ok:true};
}
/* Jalankan SEKALI untuk menambah lembar Wajah, kolom baru, dan pengaturan pencocokan */
function pasangWajah(){
  lembar('Wajah',HW);
  const p=sh('Pengaturan'),ada=p.getDataRange().getValues().map(r=>r[0]);
  [['ambang_wajah',0.5],['tolak_wajah_beda','tidak']].forEach(x=>{if(ada.indexOf(x[0])<0)p.appendRow(x)});
  [['Hadir Siswa',HS],['Hadir Guru',HG]].forEach(([n,h])=>{const s=lembar(n,h);s.getRange(1,1,1,h.length).setValues([h])});
  const a=sh('Akun');if(a.getRange(1,4).getValue()!=='Peran')a.getRange(1,4).setValue('Peran');
  folderNama(DriveApp.getRootFolder(),'Wajah Acuan SI-ABSEN');
}
