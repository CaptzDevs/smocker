import puppeteer from "puppeteer";
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

// ใช้
async function crawl() {
  const browser = await puppeteer.launch({
    headless: false,
  });

  const page = await browser.newPage();



  await page.goto("https://app-au3.wfs.cloud/#/externalPage/https%3A%2F%2Fbdms.wta-au3.wfs.cloud%2Fworkforce%2FAsgnmtPicker.do%3Faction%3DcreateDefault%26timeSchedType%3DTIME_ENTRY%26windowMode%3DoneEmployeeMode%26securityMode%3DemployeeSelfEntry%26validateCache%3Dtrue%26embeddedMode%3Dtrue%26redirectOnLogin%3Dtrue", {
    waitUntil: "networkidle2",
  });


 

  const data = await page.evaluate(() => {
    return Array.from(document.querySelectorAll(".item")).map(el => ({
      title: el.querySelector(".title")?.innerText,
      link: el.querySelector("a")?.href,
    }));
  });
await sleep(3000); // 3 วินาที

  console.log(data);
  await browser.close();
}

crawl();

