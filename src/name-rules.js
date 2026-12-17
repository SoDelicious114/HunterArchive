'use strict';
const NameRules=(()=>{
 const roles=[
  {field:'CharName',key:'name',label:'猎人',icon:'Swords',tone:'#ae7533'},
  {field:'OtomoName',key:'cat',label:'随从艾露猫',icon:'Cat',tone:'#805acc'},
  {field:'SeikretName',key:'bird',label:'鹭鹰龙',icon:'Bird',tone:'#287cca'},
  {field:'PugeeName',key:'pig',label:'噗吱猪',icon:'PawPrint',tone:'#d8788d'}
 ];
 function width(s){
  let n=0;
  for(const ch of s)n+=/^[\x20-\x7e\uff61-\uff9f]$/u.test(ch)?1:2;
  return n
 }
 function problem(s){
  if(typeof s!=='string'||!s.trim())return '名字不能为空';
  if(s.trim()!==s)return '首尾请勿留空格';
  if(/[<>\p{Cc}\p{Cs}\p{Cf}\p{Zl}\p{Zp}\p{Default_Ignorable_Code_Point}]/u.test(s))return '请移除尖括号、控制符或不可见字符';
  if(width(s)>20||s.length>20)return '超出长度，请缩短名字';
  return ''
 }
 return {roles,width,problem}
})();
if(typeof module!=='undefined')module.exports=NameRules;

