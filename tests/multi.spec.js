const {test,expect,devices}=require('@playwright/test');
test('desktop e mobile se veem e conversam',async({browser,baseURL})=>{
 const open=async(opts,name)=>{const p=await(await browser.newContext({...opts,baseURL})).newPage();await p.goto('/');
  await p.fill('#name',name);await p.fill('#pass','senha123');await p.click('text=Entrar no mundo');await expect(p.locator('#who')).toContainText(name);return p};
 const id=Date.now()%100000,pc=await open(devices['Desktop Chrome'],'Pc'+id),cel=await open(devices['Pixel 5'],'Cel'+id);
 for(const [p,other] of [[pc,'Cel'+id],[cel,'Pc'+id]])await expect.poll(()=>p.evaluate(n=>Object.values(ents).some(c=>c.t.text===n),other)).toBe(true);
 await expect(cel.locator('#joy')).toBeVisible();await expect(pc.locator('#joy')).toBeHidden();
 await pc.fill('#msg','ola celular');await pc.press('#msg','Enter');await expect(cel.locator('#log')).toContainText('ola celular');
});
