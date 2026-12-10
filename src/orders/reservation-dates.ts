export function reservationDates(start:string,end:string,today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Mexico_City',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())) {
 const valid=(v:string)=>/^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0,10)===v;
 if(!valid(start)||!valid(end)||start<today||end<=start) throw new Error('Fechas inválidas: la salida debe ser posterior a la entrada y no se admiten fechas pasadas');
 const checkIn=new Date(start),checkOut=new Date(end);
 const nights=(checkOut.getTime()-checkIn.getTime())/86400000;
 if(nights>30) throw new Error('Máximo 30 noches por reservación');
 return {checkIn,checkOut,nights};
}
