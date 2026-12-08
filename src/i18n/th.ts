// Thai UI text. Typed against the English catalog, so a missing key is a compile error.
// The product title stays "The Card Lounge" in Thai (A-18).
import type { MessageId } from './en'

export const th: Record<MessageId, string> = {
  'app.title': 'The Card Lounge',
  'app.subtitle': 'เกมไพ่คลาสสิก',
  'app.version': 'เวอร์ชัน {version}',

  'game.crazyEights': 'เครซีเอตส์',
  'game.crazyEights.tagline': 'ลงไพ่ให้ตรงแต้มหรือดอก ไพ่ 8 ใช้แทนได้ทุกดอก แต้มโทษน้อยที่สุดชนะ',

  'title.newMatch': 'เริ่มเกมใหม่',
  'title.resume': 'เล่นต่อ',
  'title.resumeDetail': '{format} · รอบที่ {round} จาก {total}',

  'settings.language': 'ภาษา',
  'settings.speed': 'ความเร็ว AI',
  'speed.normal': 'ปกติ',
  'speed.fast': 'เร็ว',

  'format.title': 'เลือกรูปแบบการเล่น',
  'format.quick': 'ด่วน',
  'format.standard': 'มาตรฐาน',
  'format.extended': 'ยาว',
  'format.rounds': '{count} รอบ',
  'format.start': 'เริ่มเกม',

  'common.back': 'ย้อนกลับ',
  'common.cancel': 'ยกเลิก',
  'common.close': 'ปิด',
  'common.ok': 'ตกลง',

  'howto.title': 'วิธีเล่น',
  'howto.1': 'ทุกคนเริ่มด้วยไพ่ 5 ใบ ลงไพ่ 1 ใบที่ตรงกับแต้มหรือดอกของไพ่ใบบนสุด',
  'howto.2': 'ไพ่ 8 ใช้แทนได้ทุกดอก ลงได้ทุกเมื่อ แล้วเลือกดอกถัดไป',
  'howto.3': 'ถ้าไม่มีไพ่ที่ลงได้ ให้จั่ว 1 ใบ ถ้าลงได้จะลงทันทีหรือเก็บไว้แล้วจบตาก็ได้',
  'howto.4': 'รอบจบเมื่อมีคนลงไพ่ใบสุดท้าย ไพ่ที่เหลือในมือเป็นแต้มโทษ: ไพ่ 8 นับ 50, J Q K นับ 10, A นับ 1, ใบอื่นนับตามตัวเลข',
  'howto.5': 'เมื่อจบรอบสุดท้าย ผู้ที่มีแต้มโทษรวมน้อยที่สุดชนะ',

  'confirm.abandon.title': 'เริ่มเกมใหม่ไหม',
  'confirm.abandon.body': 'เกมเครซีเอตส์ที่เล่นค้างไว้จะถูกยกเลิก',
  'confirm.abandon.ok': 'ยกเลิกเกมเดิมและเริ่มใหม่',

  'table.round': 'รอบ {round}/{total}',
  'table.menu': 'เมนู',
  'table.you': 'คุณ',
  'table.points': '{points} แต้ม',
  'table.stock': 'กองจั่ว: {count} ใบ',
  'table.discard': 'กองทิ้ง',
  'table.chosenSuit': 'ลง{suit}',
  'table.hand': 'ไพ่ในมือของคุณ',

  'prompt.yourTurn': 'ตาคุณ: ลงไพ่ที่ตรงแต้มหรือดอก',
  'prompt.yourTurnSuit': 'ตาคุณ: ลงไพ่{suit} หรือไพ่ 8',
  'prompt.draw': 'ไม่มีไพ่ที่ลงได้ จั่วจากกองจั่ว',
  'prompt.drawn': 'คุณจั่วได้ไพ่ที่ลงได้ จะลงเลยหรือเก็บไว้',
  'prompt.pass': 'ไม่มีไพ่ให้ลงและไม่มีไพ่ให้จั่ว',
  'prompt.waiting': '{name} กำลังเล่น…',
  'prompt.tapToSpeed': 'แตะที่โต๊ะเพื่อเร่ง',
  'prompt.clickToSpeed': 'คลิกที่โต๊ะเพื่อเร่ง',

  'action.play': 'ลงเลย',
  'action.keep': 'เก็บไว้',
  'action.pass': 'ผ่าน',

  'bubble.drew': 'จั่วไพ่',
  'bubble.passed': 'ผ่าน',
  'bubble.kept': 'เก็บไพ่ไว้',
  'bubble.chose': 'เลือก{suit}',

  'suit.C': 'ดอกจิก',
  'suit.D': 'ข้าวหลามตัด',
  'suit.H': 'โพแดง',
  'suit.S': 'โพดำ',
  'suitPicker.title': 'เลือกดอกถัดไป',
  'suitPicker.suggested': 'แนะนำ',

  'rank.2': '2', 'rank.3': '3', 'rank.4': '4', 'rank.5': '5', 'rank.6': '6', 'rank.7': '7', 'rank.8': '8', 'rank.9': '9',
  'rank.T': '10', 'rank.J': 'J', 'rank.Q': 'Q', 'rank.K': 'K', 'rank.A': 'A',
  'card.name': '{suit} {rank}',

  'summary.roundTitle': 'รอบที่ {round} จาก {total}',
  'summary.wentOut': '{name} ลงไพ่หมดมือ!',
  'summary.youWentOut': 'คุณลงไพ่หมดมือ!',
  'summary.blocked': 'รอบตัน: ไม่มีใครลงไพ่ได้',
  'summary.left': 'ไพ่ที่เหลือ',
  'summary.round': 'รอบนี้',
  'summary.total': 'รวม',
  'summary.next': 'รอบถัดไป',
  'summary.results': 'ดูผลการแข่งขัน',

  'results.title': 'ผลการแข่งขัน',
  'results.youWin': 'คุณชนะ!',
  'results.youShareWin': 'คุณชนะร่วม!',
  'results.youPlaced': 'คุณได้อันดับ {place}',
  'results.place.1': 'ที่ 1', 'results.place.2': 'ที่ 2', 'results.place.3': 'ที่ 3', 'results.place.4': 'ที่ 4',
  'results.tie': 'เสมอ',
  'results.lowestWins': 'แต้มโทษรวมน้อยที่สุดชนะ',
  'results.playAgain': 'เล่นอีกครั้ง',
  'results.menu': 'เมนูหลัก',

  'menu.title': 'เมนู',
  'menu.resume': 'เล่นต่อ',
  'menu.leave': 'บันทึกแล้วออก',
  'menu.leaveNote': 'เกมของคุณถูกบันทึกไว้แล้ว เล่นต่อได้จากเมนูหลัก',

  'notice.matchDiscarded': 'โหลดเกมที่บันทึกไว้ไม่ได้ จึงลบเกมนั้นออก',
  'notice.saveReset': 'อ่านข้อมูลที่บันทึกไว้ไม่ได้ จึงเริ่มข้อมูลใหม่',
  'notice.newerVersion': 'ความคืบหน้าของคุณถูกบันทึกโดยเกมเวอร์ชันที่ใหม่กว่า เวอร์ชันนี้จะไม่แก้ไขข้อมูลนั้น',
  'notice.storage': 'ขณะนี้บันทึกความคืบหน้าไม่ได้',

  'character.c1': 'เอวา', 'character.c2': 'เบน', 'character.c3': 'ชัย',
  'character.c4': 'ดารา', 'character.c5': 'แอล', 'character.c6': 'ฟินน์',
}
