exports.locale='zh_TW';
exports.desc=t=>t+'。認識天然石研究社的虛構角色，看看每位成員的設計靈感來自哪種天然石。';
const colors={clear:'透明',white:'白色',pink:'粉紅色',red:'紅色',orange:'橘色',yellow:'黃色',green:'綠色',lightblue:'淺藍色',blue:'藍色',purple:'紫色',brown:'棕色',black:'黑色','gold-silver':'金色與銀色',rainbow:'彩色'};
exports.title=(p,m,c)=>'天然石研究社｜'+(m?Number(m[1])+' 月壽星':c?colors[c[1]]+'天然石':({'zukan/':'社團成員圖鑑','zukan/color/':'依顏色找天然石','zukan/birthday/':'依出生月份找成員','zukan/stones/':'天然石與對應成員'})[p]);
exports.memberTitle='社團成員圖鑑 · ';
exports.linkLabel=title=>title.replace(/^天然石研究社｜/,'');
