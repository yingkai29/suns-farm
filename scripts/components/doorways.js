const doorNames = [
  ['trail','经历档案','study'], ['works','作品放映间','project'],
  ['honors','咩的荣誉','ribbon'], ['skills','咩会什么','toolbox']
];
const directory = document.createElement('dialog');
directory.className = 'tag-directory';
directory.setAttribute('aria-label','农场目录');
const rack = document.createElement('nav');
rack.className = 'tag-rack';
doorNames.forEach(([route, label, pose],i)=>{
  const link = document.createElement('a');
  link.href = 'farm/'+route+'/index.html';
  link.className = 'hanging-tag';
  link.style.setProperty('--i',i);
  link.innerHTML = '<i class="twine" aria-hidden="true"></i><span class="tag-paper"><img loading="lazy" alt="" src="assets/miemie/'+pose+'.webp"><b>'+label+'</b></span>';
  rack.append(link);
});
const leave = document.createElement('button');
leave.textContent='收起吊牌 ×';
leave.className='tag-close';
leave.addEventListener('click',()=>directory.close());
directory.append(rack,leave);
document.body.append(directory);
for(const opener of document.querySelectorAll('[data-directory]')) {
  opener.setAttribute('aria-expanded', 'false');
  opener.addEventListener('click',()=>{
    opener.setAttribute('aria-expanded','true');
    directory.showModal();
  });
  directory.addEventListener('close',()=>opener.setAttribute('aria-expanded','false'));
}

