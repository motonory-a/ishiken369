exports.locale='en_US';
exports.desc=t=>t+' — Explore the fictional members of the Ishiken mineral club and the stones behind their designs.';
exports.title=(p,m,c)=>'Ishiken · '+(m?'Birthdays in '+new Date(2020,+m[1]-1,1).toLocaleString('en',{month:'long'}):c?'Stone colors · '+c[1].replace('lightblue','light blue').replace('gold-silver','gold and silver'):({'zukan/':'Club members','zukan/color/':'Stone colors','zukan/birthday/':'Club members’ birthdays','zukan/stones/':'Stones'})[p]);
