// Curated Indonesian facts. The vocabulary is deliberately finite. Shot
// construction belongs to the shared photographic vocabulary in lens.mjs.
import {photograph} from './lens.mjs';

const subjects=[
 {id:'saturn',match:/\bsaturn(us)?\b/i,name:'Saturnus',color:'#ffe4b3',accent:'#7e5135',tilt:.32,
 source:'https://science.nasa.gov/saturn/facts/',title:'Rahasia cincin Saturnus',facts:[
 ['reveal','Dari jauh','Apa sebenarnya cincin Saturnus?',true],
 ['profile','Ilusi','Dari sini, tampak seperti piringan.'],
 ['observer','Pengamatan','Tapi coba kita dekati.',true],
 ['glide','Tepi cincin','Bentuk utuh itu mulai pecah.',true],
 ['field','Partikel','Ada miliaran keping es dan batuan.',true],
 ['macro','Kristal','Sebagian sekecil butiran debu.'],
 ['drift','Skala','Ada juga yang sebesar rumah.',true],
 ['profile','Orbit','Semuanya mengorbit Saturnus.',true],
 ['machine','Kecepatan','Yang lebih dekat bergerak lebih cepat.'],
 ['diagram','Pita','Dari atas, tampak banyak pita.'],
 ['gap','Celah','Di antara cincin A dan B,',true],
 ['measure','Divisi Cassini','ada celah selebar empat ribu tujuh ratus kilometer.',true],
 ['edge','Ketebalan','Tapi ketebalan cincin utamanya?'],
 ['scale','Ketebalan','Umumnya hanya sekitar sepuluh meter.'],
 ['return','Saturnus','Begitu tipis, begitu luas.',true]
 ]},
 {id:'uranus',match:/\buranus\b/i,name:'Uranus',color:'#ace8ed',accent:'#639fb4',tilt:1.38,
 source:'https://science.nasa.gov/uranus/facts/',title:'Cincin tersembunyi Uranus',facts:[
 ['reveal','Uranus','Uranus juga punya cincin.',true],
 ['observer','Pengamatan','Mengapa kita jarang melihatnya?',true],
 ['profile','Warna','Coba lihat tepi planet biru ini.'],
 ['glide','Pita tipis','Sebagian cincinnya sangat redup.',true],
 ['diagram','Jumlah','Ada tiga belas cincin yang dikenal.',true],
 ['edge','Sistem dalam','Sebelas membentuk kelompok dalam.',true],
 ['gap','Lebar','Sebagian besar sempit dan gelap.'],
 ['profile','Cincin luar','Dua lainnya berada lebih jauh.',true],
 ['diagram','Debu','Ada juga pita debu halus.'],
 ['observer','Sudut pandang','Perhatikan arah cincinnya.'],
 ['reveal','Sumbu','Planet ini berputar hampir menyamping.',true],
 ['edge','Bidang orbit','Cincinnya pun tampak miring.',true],
 ['glide','Tampilan','Dari tepi, bentuknya seperti garis.'],
 ['diagram','Perspektif','Dari atas, lingkarannya terlihat.'],
 ['return','Uranus','Cincin bukan milik Saturnus saja.',true]
 ]}
];
export function identify(concept,seconds){
 const hits=subjects.filter(s=>s.match.test(concept));
 if(hits.length!==1||!/(cincin|rings?)/i.test(concept))
   throw Error('Pilih satu topik lokal, cincin Saturnus atau cincin Uranus. Gunakan chat eksternal untuk topik lain.');
 if(![30,48,60].includes(seconds))throw Error('Durasi dokumenter tersedia dalam 30, 48 atau 60 detik.');
 return hits[0];
}
export function documentary(book){
 const {film,concept}=book,subject=identify(concept,film.seconds);
 const facts=subject.facts.filter(f=>film.seconds!==30||f[3]);
 const more=film.seconds===60;
 const roles=facts.map(([role,label,line],i)=>({role,label,line,seconds:more?(i%5===1?3:4):3}));
 roles.push({role:'ending',label:'Penutup',line:'',seconds:3});
 const long=roles.findIndex(s=>s.role==='measure');
 if(long>=0){roles[long].seconds++;roles[long-1].seconds--}
 const beats=roles.map((shot,i)=>photograph(subject,roles,i,film));
 return {data:{version:2,title:subject.title,scenes:beats},roles,source:subject.source};
}

