const API='https://script.google.com/macros/s/AKfycbwNncfrtGngNJIq8kc7H18o0v9o5jsUCjN1jz_W05Nh6Woazue6IosIk9oKiSHTx97rdA/exec';
const P=new URLSearchParams(location.search),BASE=location.origin+location.pathname;
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const MODE=P.get('mode')||'',PESERTA=!!P.get('t'),K=P.get('k')||'';
const setJudul=t=>{if(t){$('judul').textContent=t;document.title=t+' · SI-ABSEN'}};
$('tgl').textContent=new Date().toLocaleDateString('id-ID',{weekday:'long',day:'numeric',month:'long',year:'numeric'});

document.addEventListener('pointermove',e=>{
  const g=e.target.closest&&e.target.closest('.glass');if(!g)return;
  const r=g.getBoundingClientRect();
  g.style.setProperty('--mx',(e.clientX-r.left)+'px');g.style.setProperty('--my',(e.clientY-r.top)+'px');
});

let tI;
function idleText(t){$('it').textContent=t}
function island(nama,sub,ms){
  $('in').textContent=nama;$('is').textContent=sub;$('iav').textContent=nama.trim().charAt(0).toUpperCase();
  const e=$('isl');e.classList.add('x');clearTimeout(tI);tI=setTimeout(()=>e.classList.remove('x'),ms||3400);
}

/* ===== SESI PETUGAS ===== */
const SESI_KEY='sesi_siabsen',sleep=ms=>new Promise(r=>setTimeout(r,ms));
function getSesi(){
  try{const s=JSON.parse(localStorage.getItem(SESI_KEY)||'null');if(s&&s.exp>Date.now()/1000)return s}catch(e){}
  localStorage.removeItem(SESI_KEY);return null;
}
const sesiToken=()=>{const s=getSesi();return s?s.s:''};
function sesiHabis(){localStorage.removeItem(SESI_KEY);location.reload()}
function keluar(){localStorage.removeItem(SESI_KEY);location.href=BASE}
function showLogin(){$('app').hidden=true;$('login').hidden=false}
function showApp(){$('login').hidden=true;$('app').hidden=false;suara()}
function mulai(){
  const s=getSesi();$('who').textContent='Masuk sebagai '+s.nama;$('akun').hidden=false;
  if(MODE==='layar')runLayar();else if(MODE==='manual')runHP();
  else if(MODE==='wajah'){
    if(s.peran==='admin')runWajah();
    else{$('sapa').textContent=s.nama;$('v-menu').hidden=false;idleText('Khusus admin')}
  }
  else{$('sapa').textContent=s.nama;$('v-menu').hidden=false;$('menuWajah').hidden=s.peran!=='admin';idleText('Menu petugas');menuKegiatan()}
}
(function(){
  const btn=document.querySelector('#lf button');let busy=false;
  $('lshow').addEventListener('change',()=>{$('lp').type=$('lshow').checked?'text':'password'});
  $('lf').addEventListener('submit',async e=>{
    e.preventDefault();if(busy)return;
    const user=$('lu').value.trim(),pass=$('lp').value;
    if(!user||!pass){$('lerr').textContent='Isi nama pengguna dan kata sandi';return}
    $('lerr').textContent='';busy=true;
    btn.classList.add('proses');
    try{
  const [d]=await Promise.all([
    fetch(API,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({aksi:'login',user,pass})}).then(r=>r.json()),
    sleep(1100)
  ]);
  if(d.ok){
    localStorage.setItem(SESI_KEY,JSON.stringify({s:d.sesi,nama:d.nama,peran:d.peran,exp:d.exp}));$('lp').value='';
    btn.classList.add('sukses');await sleep(900);showApp();mulai();
  }else{$('lerr').textContent=d.message||'Gagal masuk';btn.classList.remove('proses')}
  }catch(err){$('lerr').textContent='Tidak bisa terhubung. Coba lagi.';btn.classList.remove('proses')}
    busy=false;
  });
  $('btnKeluar').addEventListener('click',keluar);
})();

async function menuKegiatan(){
  const pilih=()=>{const k=$('menuKeg').value,q=k?'&k='+encodeURIComponent(k):'';
    $('menuLayar').href='?mode=layar'+q;$('menuManual').href='?mode=manual'+q};
  $('menuKeg').onchange=pilih;
  try{
    const d=await(await fetch(API+'?action=kegiatan&sesi='+encodeURIComponent(sesiToken()))).json();
    if(d.status==='sesi'){sesiHabis();return}
    if(!d.ok)throw new Error(d.message||'gagal');
    const tgl=t=>new Date(t+'T00:00:00').toLocaleDateString('id-ID',{day:'numeric',month:'short',year:'numeric'});
    $('menuKeg').innerHTML='<option value="">Absen harian (masuk madrasah)</option>'+
      ((d.kegiatan||[]).length?'<optgroup label="Kegiatan hari ini">'+d.kegiatan.map(k=>
        '<option value="'+esc(k.id)+'">'+esc(k.nama)+' · '+esc(k.untuk)+(k.mulai?' · '+esc(k.mulai)+(k.tutup?'–'+esc(k.tutup):''):'')+'</option>').join('')+'</optgroup>':'')+
      ((d.mendatang||[]).length?'<optgroup label="Akan datang (belum bisa dibuka)">'+d.mendatang.map(k=>
        '<option disabled>'+esc(tgl(k.tanggal))+' · '+esc(k.nama)+'</option>').join('')+'</optgroup>':'');
    $('menuInfo').textContent=(d.kegiatan||[]).length?'':'Tidak ada kegiatan yang aktif hari ini. Kegiatan muncul pada tanggalnya, dan hanya bila kolom Aktif di sheet Kegiatan bernilai ya.';
  }catch(e){$('menuInfo').textContent='Daftar kegiatan gagal dimuat ('+e.message+'). Pastikan Code.gs terbaru sudah diterapkan sebagai Versi baru.'}
  pilih();
}

/* ===== LAYAR QR ===== */
function runLayar(){
  $('v-layar').hidden=false;idleText('Menyambungkan…');
  let token='',sisa=0,periode=60,lastNo=null;
  function drawQR(url){
    const q=qrcode(0,'M');q.addData(url);q.make();
    const n=q.getModuleCount();let p='';
    for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(q.isDark(r,c))p+='M'+c+' '+r+'h1v1h-1z';
    const s=$('qr');s.setAttribute('viewBox','-2 -2 '+(n+4)+' '+(n+4));
    s.innerHTML='<path d="'+p+'" fill="#08163a"/>';s.classList.remove('qf');void s.getBoundingClientRect();s.classList.add('qf');
  }
  function renderList(h,prev){
    $('ls').innerHTML=h.map(x=>{
      const telat=x.status==='Terlambat';
      return '<div class="rw'+(prev!==null&&x.no>prev?' n':'')+'"><div class="av">'+esc(x.nama.trim().charAt(0).toUpperCase())+'</div>'+
      '<div style="min-width:0;flex:1"><div class="nm">'+esc(x.nama)+'</div><div class="sb">'+esc(x.kategori)+' · '+esc(x.instansi)+
      ' · <span style="color:'+(telat?'#ffb27a':'var(--ok)')+'">'+esc(x.status)+'</span></div></div><div class="tm">'+esc(x.jam)+'</div></div>';
    }).join('')||'<div style="color:var(--mut);text-align:center;padding:30px 0">Belum ada yang absen</div>';
  }
  function renderKat(ks,total,telat){
    const kuota=ks.reduce((a,k)=>a+k.kuota,0);
    $('tot').textContent=total;$('totk').textContent='hadir dari '+kuota+', '+telat+' terlambat';
    $('katList').innerHTML=ks.map(k=>{
      const p=k.kuota?Math.min(100,k.hadir/k.kuota*100):0;
      return '<div class="kr"><div class="kt"><span>'+esc(k.nama)+'</span><b>'+k.hadir+' / '+k.kuota+'</b></div><div class="bar"><i style="width:'+p+'%"></i></div></div>';
    }).join('');
  }
  async function poll(){
    try{
      const d=await(await fetch(API+'?action=layar&sesi='+encodeURIComponent(sesiToken())+(K?'&k='+encodeURIComponent(K):''))).json();
      if(!d.ok){if(d.status==='sesi'){sesiHabis();return}idleText(d.message||'Gagal memuat');return}
      setJudul(d.kegiatan);
      if(d.token!==token){token=d.token;drawQR(BASE+'?t='+d.token+(K?'&k='+encodeURIComponent(K):''))}
      sisa=d.sisa;periode=d.periode;
      const maxNo=d.hadir.reduce((m,h)=>Math.max(m,h.no),0);
      renderList(d.hadir,lastNo);renderKat(d.kategori,d.total,d.telat);
      if(lastNo!==null&&maxNo>lastNo&&d.hadir.length){const h=d.hadir[0];island(h.nama,h.instansi+' · '+h.status)}
      lastNo=Math.max(lastNo||0,maxNo);
    }catch(e){}
  }
  setInterval(()=>{
    if(sisa>0)sisa--;const t=Math.floor(sisa/60)+':'+String(sisa%60).padStart(2,'0');
    $('cl').textContent=t;idleText('Kode berganti '+t);$('cbar').style.width=(periode?sisa/periode*100:0)+'%';
  },1000);
  setInterval(poll,3000);poll();
}

/* ===== HP SISWA/GURU & INPUT MANUAL ===== */
function devId(){
  let d=localStorage.getItem('dev');
  if(!d){d=(window.crypto&&crypto.randomUUID)?crypto.randomUUID():String(Math.random()).slice(2)+Date.now();localStorage.setItem('dev',d)}
  return d;
}
const lokasi=()=>new Promise(res=>{
  if(!navigator.geolocation)return res(null);
  navigator.geolocation.getCurrentPosition(p=>res({lat:p.coords.latitude,lng:p.coords.longitude}),()=>res(null),{enableHighAccuracy:true,timeout:15000,maximumAge:0});
});
let stream=null;
function kameraMati(){if(stream){stream.getTracks().forEach(t=>t.stop());stream=null}}
async function runHP(){
  $('v-hp').hidden=false;
  const manual=MODE==='manual',hari=new Date().toLocaleDateString('sv')+(K?'_'+K:'');
  idleText(manual?'Input manual petugas':'Absensi harian');
  if(manual)$('evt').textContent='Input manual petugas';
  const showErr=m=>{$('err').textContent=m};
  function showDone(nama,jam,ket){
    kameraMati();$('form').hidden=true;$('done').hidden=false;
    $('dn').textContent=nama;$('dj').textContent='Pukul '+jam+(ket?' · '+ket:'');island(nama,ket||'Kehadiran tercatat');
  }
  const saved=localStorage.getItem('absen_'+hari);
  if(saved&&!manual){const s=saved.split('|');showDone(s[0],s[1],s[2]);return}
  let cfg;
  try{cfg=await(await fetch(API+'?action=config'+(K?'&k='+encodeURIComponent(K):''))).json()}
  catch(e){$('selKat').innerHTML='<option value="">Tidak bisa terhubung</option>';showErr('Tidak bisa terhubung. Muat ulang halaman.');return}
  if(cfg.ok===false){$('selKat').innerHTML='<option value="">'+esc(cfg.message)+'</option>';showErr(cfg.message);return}
  if(cfg.kegiatan){setJudul(cfg.kegiatan);$('evt').textContent=(manual?'Input manual · ':'Absen · ')+cfg.kegiatan}
  const pakaiGPS=cfg.mode==='luring'&&!manual,pakaiFoto=!!cfg.foto&&!manual;
  let fotoData='';
  async function kameraNyala(){
    $('fotoWrap').hidden=false;fotoData='';$('snap').hidden=true;$('cam').hidden=false;$('oval').hidden=false;
    $('btnFoto').textContent='Ambil foto';$('fotoKet').textContent='Posisikan wajah di dalam lingkaran, lalu ambil foto.';
    muatModel();
    if(stream)return;
    try{stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:960},height:{ideal:720}},audio:false});$('cam').srcObject=stream}
    catch(e){showErr('Kamera tidak bisa dibuka. Izinkan akses kamera di browser, lalu muat ulang halaman.')}
  }
  let fotoDesk=null;
  async function ambilFoto(){
    const v=$('cam'),vw=v.videoWidth,vh=v.videoHeight;
    if(!vw)return showErr('Kamera belum siap. Tunggu sebentar.');
    let sw=vh*3/4,sh=vh;if(sw>vw){sw=vw;sh=vw*4/3}
    const c=document.createElement('canvas');c.width=360;c.height=480;
    const x=c.getContext('2d');x.translate(360,0);x.scale(-1,1);
    x.drawImage(v,(vw-sw)/2,(vh-sh)/2,sw,sh,0,0,360,480);
    fotoData=c.toDataURL('image/jpeg',.75);
    $('snap').src=fotoData;$('snap').hidden=false;v.hidden=true;$('oval').hidden=true;
    $('btnFoto').textContent='Ulangi foto';showErr('');fotoDesk=null;
    $('fotoKet').textContent='Memeriksa wajah…';$('go').disabled=true;
    const r=await deskriptor(c);$('go').disabled=false;
    if(r.gagal==='wajah'){kameraNyala();showErr('Wajah tidak terdeteksi. Hadapkan wajah ke kamera di tempat yang cukup terang, lalu ulangi foto.');return}
    fotoDesk=r.desk||null;
    $('fotoKet').textContent='Wajah sudah jelas? Lanjut tekan Absen sekarang.';
  }
  $('btnFoto').onclick=()=>fotoData?kameraNyala():ambilFoto();
  if(pakaiGPS&&!cfg.kegiatan)$('evt').textContent='Absen di madrasah (lokasi akan diperiksa)';
  $('selKat').innerHTML='<option value="">Pilih: siswa, guru, atau tendik</option>'+cfg.kategori.map(k=>'<option>'+esc(k.nama)+'</option>').join('');
  function pasangNama(){
    const k=cfg.kategori.find(x=>x.nama===$('selKat').value),j=$('inst')?$('inst').value:'',w=$('namaWrap');
    if(!k||!j){w.innerHTML='';return}
    const d=k.daftar[j]||{nama:[]};
    w.innerHTML='<label for="nama">Pilih nama</label><select id="nama"><option value="">Pilih nama</option>'+d.nama.map(n=>'<option>'+esc(n)+'</option>').join('')+'</select>';
    $('nama').onchange=()=>{if(pakaiFoto&&$('nama').value)kameraNyala()};
  }
  $('selKat').onchange=()=>{
    const k=cfg.kategori.find(x=>x.nama===$('selKat').value);showErr('');$('namaWrap').innerHTML='';
    if(!k){$('instWrap').innerHTML='';return}
    $('instWrap').innerHTML='<label for="inst">'+(k.nama==='Siswa'?'Kelas':'Jabatan')+'</label><select id="inst"><option value="">Pilih</option>'+
      k.instansi.map(i=>'<option>'+esc(i)+'</option>').join('')+'</select>';
    $('inst').onchange=pasangNama;
    if(k.instansi.length===1){$('inst').value=k.instansi[0];pasangNama()}
  };
  let busy=false;
  $('go').onclick=async()=>{
    if(busy)return;
    const kategori=$('selKat').value,inst=$('inst')?$('inst').value:'',nama=$('nama')?$('nama').value:'';
    if(!kategori)return showErr('Pilih siswa, guru, atau tendik dulu');
    if(!inst)return showErr('Pilih kelas atau bagian dulu');
    if(!nama)return showErr('Pilih nama dulu');
    if(pakaiFoto&&!fotoData)return showErr('Ambil foto wajah dulu');
    showErr('');busy=true;
    let pos=null;
    if(pakaiGPS){
      $('go').textContent='Memeriksa lokasi…';pos=await lokasi();
      if(!pos){showErr('Lokasi tidak terbaca. Nyalakan GPS dan izinkan akses lokasi, lalu coba lagi.');busy=false;$('go').textContent='Absen sekarang';return}
    }
    $('go').textContent='Mengirim…';
    try{
      const d=await(await fetch(API,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},
        body:JSON.stringify({token:P.get('t'),k:K,sesi:manual?sesiToken():'',kategori,instansi:inst,nama,device:devId(),lat:pos&&pos.lat,lng:pos&&pos.lng,foto:pakaiFoto?fotoData:'',desk:pakaiFoto?fotoDesk:null})})).json();
      if(d.status==='sesi'){sesiHabis();return}
      if(d.status==='success'||d.status==='duplicate'){
        if(manual){island(nama,d.status==='success'?d.ket:'Sudah absen pukul '+d.jam);pasangNama()}
        else{localStorage.setItem('absen_'+hari,d.nama+'|'+d.jam+'|'+d.ket);showDone(d.nama,d.jam,d.ket)}
      }else showErr(d.message||'Gagal mencatat. Coba lagi.');
    }catch(e){showErr('Tidak bisa terhubung. Coba lagi.')}
    busy=false;$('go').textContent='Absen sekarang';
  };
}

/* ===== SUARA VIDEO LATAR ===== */
const bv=$('bgv'),bs=$('btnSuara');
function setIkon(){if(bs&&!PESERTA)bs.textContent=bv.muted?'Nyalakan suara':'Matikan suara'}
function suara(){
  if(!bv)return;bv.muted=PESERTA;const p=bv.play();
  if(p&&p.catch)p.catch(()=>{bv.muted=true;return bv.play().catch(()=>{})}).then(setIkon);else setIkon();
}
if(bs){
  if(PESERTA)bs.hidden=true;
  bs.addEventListener('click',()=>{bv.muted=!bv.muted;bv.play().catch(()=>{});setIkon()});
  document.addEventListener('pointerdown',e=>{if(!e.target.closest('#btnSuara'))suara()},{once:true});
}

if(PESERTA){showApp();runHP()}else if(getSesi()){showApp();mulai()}else showLogin();
