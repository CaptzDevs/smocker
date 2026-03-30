import React, { useEffect, useRef, useState } from "react";
import { Table, Button, Input, Select, message, Checkbox, InputNumber, TimePicker } from "antd";
import { cn } from "../lib/utils";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
    Tooltip as ShadcnTooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from "@/components/ui/tooltip";
import dayjs from "dayjs";
const dayLabels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const { TextArea } = Input;

function parseDate(dateStr) {
    if (!dateStr) return null;
    const parts = dateStr.split(" "); // ["Mon", "02/03"]
    const [, dayMonth] = parts;
    const [day, month] = dayMonth.split("/");
    return { day: Number(day), month: Number(month) }; // { day: 2, month: 3 }
}

function parseMonth(dateStr) {
    if (!dateStr) return null;
    const parts = dateStr.split(" "); // ["Mon", "02/03"]
    const [, dayMonth] = parts;
    const [, month] = dayMonth.split("/");
    return Number(month); // 3
}

function getQuarter(month) {
    if (!month) return null;
    return Math.ceil(month / 3); // 1-4
}

function isWeekend(dateStr) {
    return dateStr.startsWith("Sat") || dateStr.startsWith("Sun");
}

function getRoundedStart(start) {
    if (!start) return null;

    const [h, m] = start.split(":").map(Number);
    const rounded = m > 0 ? h + 1 : h;

    return String(rounded).padStart(2, "0") + ":00";
}

function getRoundedEnd(end) {
    if (!end) return null;

    const [h] = end.split(":").map(Number);

    return String(h).padStart(2, "0") + ":00";
}

function calcWorkHours(start, end, noLunch = false) {
    if (!start || !end) return 0;

    const [sh, sm] = start.split(":").map(Number);
    const [eh] = end.split(":").map(Number);

    const roundedStart = sm > 0 ? sh + 1 : sh;
    const roundedEnd = eh;

    let hours = roundedEnd - roundedStart;

    // ❌ หักพักเที่ยงเฉพาะตอน noLunch = false
    if (!noLunch) {
        hours -= 1;
    }

    return Math.max(0, hours);
}


function calcRLV(start, end, date, noLunch, extraHours = 0) {
    if (!start || !end) return extraHours || 0;

    const [sh, sm] = start.split(":").map(Number);
    const [eh, em] = end.split(":").map(Number);

    const startMin = sh * 60 + sm;
    const endMin = eh * 60 + em;

    const isWeekend = date.startsWith("Sat") || date.startsWith("Sun");

    let rlv = 0;

    if (isWeekend) {
        let diff = endMin - startMin;

        if (!noLunch) {
            diff -= 60;
        }

        rlv = Math.max(0, Math.floor(diff / 60));
    } else {
        // weekday
        if (endMin > 17 * 60) {
            const diff = endMin - (17 * 60);
            rlv = Math.floor(diff / 60);
        }
    }

    // ✅ บวก extra hours เข้าไป
    return rlv + (extraHours || 0);
}

function calcADM(start, end, date, leave) {
    // 👉 ถ้าลา = 8 ชม
    if (leave) return 8;

    if (!date || isWeekend(date)) return 0;

    let adm = 0;

    // 👉 มาสาย
    if (start) {
        const [sh, sm] = start.split(":").map(Number);

        if (sh > 8 || (sh === 8 && sm > 0)) {
            const lateMin = (sh * 60 + sm) - (8 * 60);
            adm += Math.ceil(lateMin / 60);
        }
    }

    // 👉 กลับก่อน
    if (end) {
        const [eh, em] = end.split(":").map(Number);
        if (eh < 17) {
            const earlyMin = (17 * 60) - (eh * 60 + em);
            adm += Math.ceil(earlyMin / 60);
        }
    }

    return adm;
}
function toCSV(data) {
    const header = ["Date", "Start", "Rounded Start", "End", "Hours"];

    const rows = data.map(d => {
        return [
            d.date,
            d.start || "",
            getRoundedStart(d.start) ?? "",
            d.end || "",
            calcWorkHours(d.start, d.end).toFixed(2)
        ].join(",");
    });

    return [header.join(","), ...rows].join("\n");
}

const parstData = (raw) => JSON.parse(raw).map((d, i) => {
    const dayOfMonth = d.dayOfMonth || parseDate(d.date)?.day;
    const month = parseMonth(d.date);
    const nolunch = d.noLunch;
    const leave = d.leave;
    const extraHours = d.extraHours || 0;

    return {
        ...d,
        id : `${d.date}-${i}`,
        dayOfMonth,
        month,
        quarter: getQuarter(month)
    };
}).sort((a, b) => {
    if (a.month === b.month) {
        return b.dayOfMonth - a.dayOfMonth;
    }
    return b.month - a.month;
});


function loadFromStorage() {
    try {
        const raw = localStorage.getItem("timesheetData");
        if (!raw) return [];

        const parsed = JSON.parse(raw);
        return parstData(JSON.stringify(parsed));
    } catch {
        return [];
    }
}

export default function TimesheetParser() {

    const [raw, setRaw] = useState();
    const [data, setData] = useState(() => loadFromStorage());
    const [filter, setFilter] = useState("work");

    const [monthFilter, setMonthFilter] = useState("all");
    const [quarterFilter, setQuarterFilter] = useState("all");

    const isFirstRender = useRef(true);



    useEffect(() => {
        if (isFirstRender.current) {
            isFirstRender.current = false;
            return;
        }

        const handler = setTimeout(() => {
            console.log(data, 'dakdoa');

            localStorage.setItem("timesheetData", JSON.stringify(data));
            message.success("Saved to localStorage");
        }, 500); // ⏱ debounce 500ms

        return () => {
            clearTimeout(handler); // 🧹 cancel ถ้ามีการเปลี่ยน data ซ้ำ
        };

    }, [data]);


    const handleParse = () => {
        try {
            const parsed = parstData(raw);

            setData(parsed);
            message.success("Parse success");
        } catch {
            message.error("JSON ไม่ถูกต้อง");
        }
    };


    function normalizeTimeInput(value) {
        if (!value) return value;

        // เปลี่ยน . เป็น :
        value = value.replace(".", ":");

        // ถ้าเป็นตัวเลขล้วน เช่น 18 หรือ 1830
        if (/^\d+$/.test(value)) {
            if (value.length <= 2) {
                // 8 → 08:00, 18 → 18:00
                const h = value.padStart(2, "0");
                return `${h}:00`;
            }
            if (value.length === 3) {
                // 830 → 08:30
                const h = value.slice(0, 1).padStart(2, "0");
                const m = value.slice(1);
                return `${h}:${m}`;
            }
            if (value.length === 4) {
                // 1830 → 18:30
                const h = value.slice(0, 2);
                const m = value.slice(2);
                return `${h}:${m}`;
            }
        }

        // ถ้ามี :
        if (value.includes(":")) {
            let [h, m = "00"] = value.split(":");

            h = h.padStart(2, "0");
            m = m.padEnd(2, "0").slice(0, 2);

            return `${h}:${m}`;
        }

        return value;
    }

    const handleCopyCSV = () => {
        const csv = toCSV(filteredData);
        navigator.clipboard.writeText(csv);
        message.success("Copied CSV");
    };

    const filteredData = data.filter(d => {
        const isWorkOk = filter === "work" ? (d.start && d.end) : true;
        const isEmptyOk = filter === "empty" ? (!d.start && !d.end) : true;
        const isMonthOk = monthFilter === "all" ? true : Number(d.month) === Number(monthFilter);
        const isQuarterOk = quarterFilter === "all" ? true : getQuarter(Number(d.month)) === Number(quarterFilter);

        return isWorkOk && isEmptyOk && isMonthOk && isQuarterOk;
    });



    const columns = [
        {
            title: "Date", dataIndex: "date",
            render: (text, record) => {
                const isWeekend = record.date.startsWith("Sat") || record.date.startsWith("Sun");
                const isSunday = record.date.startsWith("Sun");
                const isSaturday = record.date.startsWith("Sat");
                const isToday = record.date === dayLabels[new Date().getDay()] + " " + String(new Date().getDate()).padStart(2, "0") + "/" + String(new Date().getMonth() + 1).padStart(2, "0");

                if (isToday) {
                    return <div className=" underline">{text}</div>
                }
                if (isSunday) {
                    return <div className="text-red-500">{text}</div>
                }
                if (isSaturday) {
                    return <div className="text-blue-500">{text}</div>
                }
                return text;
            }
        },
        {
            title: "Time",
            render: (_, r) => (
                <div className="flex items-center justify-start gap-2 w-fit">
                    <Input
                        value={r.start}
                        className="w-20!"
                        placeholder="HH:mm"
                        onChange={e => {
                            const value = e.target.value;

                            const newData = data.map(item =>
                                item.id === r.id
                                    ? { ...item, start: value }
                                    : item
                            );

                            setData(newData);
                        }}
                        onBlur={e => {
                            const normalized = normalizeTimeInput(e.target.value);

                            const newData = data.map(item =>
                                item.id === r.id
                                    ? { ...item, start: normalized }
                                    : item
                            );

                            setData(newData);
                        }}
                    />

                    -

                    <Input
                        value={r.end}
                        className="w-20!"
                        placeholder="HH:mm"
                        onChange={e => {
                            const value = e.target.value;

                            const newData = data.map(item =>
                                item.id === r.id
                                    ? { ...item, end: value }
                                    : item
                            );

                            setData(newData);

                        }}
                        onBlur={e => {
                            const normalized = normalizeTimeInput(e.target.value);

                            const newData = data.map(item =>
                                item.id === r.id
                                    ? { ...item, end: normalized }
                                    : item
                            );

                            setData(newData);
                        }}
                    />
                </div>
            )
        },

        {
            title: "Time (ปัด)",
            render: (_, r) => `${getRoundedStart(r.start)} - ${getRoundedEnd(r.end)}`
        },
        {
            title: "Hours",
            render: (_, r) => {
                const hours = calcWorkHours(r.start, r.end, r.noLunch);
                return <div className={cn({ "text-red-500 underline": hours < 8 })} >{hours}</div>
            }
        },
        {
            title: "RLV",
            render: (_, r) => calcRLV(r.start, r.end, r.date, r.noLunch, r.extraHours)
        },
        {
            title: "ADM",
            render: (_, r) => calcADM(r.start, r.end, r.date, r.leave)
        },

        {
            title: "Net",
            render: (_, r) => {
                const net = calcRLV(r.start, r.end, r.date, r.noLunch, r.extraHours) - calcADM(r.start, r.end, r.date, r.leave);
                return <div className={cn({ "text-red-500 underline": net < 0 }, { "text-green-500 underline": net > 0 })}>{net}</div>
            }
        },

        {
            title: "No Lunch",
            render: (_, record) => {
                const isWeekend =
                    record.date.startsWith("Sat") || record.date.startsWith("Sun");

                if (!isWeekend) return "-";

                return (
                    <Checkbox
                        checked={record.noLunch}
                        onChange={e => {
                            const newData = data.map(item =>
                                item.id === record.id
                                    ? { ...item, noLunch: e.target.checked }
                                    : item
                            );
                            setData(newData);
                        }}
                    />
                );
            }
        },
        {
            title: "Leave",
            render: (_, record) => {
                const isWeekend =
                    record.date.startsWith("Sat") || record.date.startsWith("Sun");

                if (isWeekend) return "-";
                if (!record.start || !record.end) return "-";

                return (
                    <Checkbox
                        checked={record.leave}
                        onChange={e => {
                            const newData = data.map(item =>
                                item.id === record.id
                                    ? { ...item, leave: e.target.checked }
                                    : item
                            );
                            setData(newData);
                        }}
                    />
                );
            }
        },
        {
            title: "extra Hours",
            render: (_, record) => {
                if (!record.start || !record.end) return "-";

                return (
                    <InputNumber
                        value={record.extraHours}
                        onChange={value => {

                            const newData = data.map(item =>
                                item.id === record.id
                                    ? { ...item, extraHours: value }
                                    : item
                            );
                            setData(newData);
                        }}
                    />
                );
            }
        }

    ];

    const totals = data.reduce((acc, r) => {
        const hours = calcWorkHours(r.start, r.end, r.noLunch);
        const adm = calcADM(r.start, r.end, r.date, r.leave);
        const rlv = calcRLV(r.start, r.end, r.date, r.noLunch, r.extraHours);
        const net = rlv - adm;

        return {
            totalHours: acc.totalHours + hours,
            totalADM: acc.totalADM + adm,
            totalRLV: acc.totalRLV + rlv,
            totalNet: acc.totalNet + net
        };
    }, { totalHours: 0, totalADM: 0, totalRLV: 0, totalNet: 0 });


    return (
        <div style={{ padding: 20 }} className="flex flex-col gap-4">
            {/*  <TextArea
                rows={8}
                value={raw}
                onChange={e => setRaw(e.target.value)}
                placeholder="paste JSON here..."
            /> */}
            <div style={{ marginTop: 10 }}>
                <Button type="primary" onClick={handleParse}>
                    Parse
                </Button>

                <Select
                    style={{ width: 150, marginLeft: 10 }}
                    value={filter}
                    onChange={setFilter}
                    allowClear
                    options={[
                        { label: "ทั้งหมด", value: "all" },
                        { label: "มีงาน", value: "work" },
                        { label: "ว่าง", value: "empty" }
                    ]}
                />
                <Select
                    style={{ width: 120, marginLeft: 10 }}
                    value={quarterFilter}
                    onChange={setQuarterFilter}
                    options={[
                        { label: "ทุก Q", value: "all" },
                        { label: "Q1", value: 1 },
                        { label: "Q2", value: 2 },
                        { label: "Q3", value: 3 },
                        { label: "Q4", value: 4 }
                    ]}
                />
                <Select
                    style={{ width: 120, marginLeft: 10 }}
                    value={monthFilter}
                    onChange={setMonthFilter}
                    allowClear
                    options={[
                        { label: "ทุกเดือน", value: "all" },
                        { label: "Jan", value: 1 },
                        { label: "Feb", value: 2 },
                        { label: "Mar", value: 3 },
                        { label: "Apr", value: 4 },
                        { label: "May", value: 5 },
                        { label: "Jun", value: 6 },
                        { label: "Jul", value: 7 },
                        { label: "Aug", value: 8 },
                        { label: "Sep", value: 9 },
                        { label: "Oct", value: 10 },
                        { label: "Nov", value: 11 },
                        { label: "Dec", value: 12 }
                    ]}
                />



                <Button
                    style={{ marginLeft: 10 }}
                    onClick={handleCopyCSV}
                    disabled={!filteredData.length}
                >
                    Copy CSV
                </Button>
            </div>

            <div className="flex items-center justify-center gap-2">
                <TimesheetChart data={filteredData} />
                <TimesheetHeatmap data={filteredData} />
            </div>
            <RLVTracker totals={totals} currentDate={new Date()} />
            <Table
                rowKey="id"
                columns={columns}
                dataSource={filteredData}
                pagination={false}
                summary={(pageData) => {
                    let totalHours = 0;
                    let totalADM = 0;
                    let totalRLV = 0;
                    let totalNet = 0;

                    pageData.forEach(r => {
                        const hours = calcWorkHours(r.start, r.end, r.noLunch);
                        const adm = calcADM(r.start, r.end, r.date, r.leave);
                        const rlv = calcRLV(r.start, r.end, r.date, r.noLunch, r.extraHours);
                        const net = rlv - adm;

                        totalHours += hours;
                        totalADM += adm;
                        totalRLV += rlv;
                        totalNet += net;
                    });

                    return (
                        <Table.Summary.Row>
                            {/* Date */}
                            <Table.Summary.Cell index={0}>
                                <b>Total</b>
                            </Table.Summary.Cell>

                            {/* Time */}
                            <Table.Summary.Cell index={1} />

                            {/* Time (ปัด) */}
                            <Table.Summary.Cell index={2} />

                            {/* Hours */}
                            <Table.Summary.Cell index={3}>
                                <b>{totalHours.toFixed(2)}</b>
                            </Table.Summary.Cell>

                            {/* RLV */}
                            <Table.Summary.Cell index={4}>
                                <b>{totalRLV}</b>
                            </Table.Summary.Cell>

                            {/* ADM */}
                            <Table.Summary.Cell index={5}>
                                <b>-{totalADM}</b>
                            </Table.Summary.Cell>



                            {/* Net */}
                            <Table.Summary.Cell index={6}>
                                <b className={cn({ "text-red-500 underline": totalNet < 0 }, { "text-green-500 underline": totalNet > 0 })} >{totalNet}</b>
                            </Table.Summary.Cell>

                            {/* No Lunch */}
                            <Table.Summary.Cell index={7} />
                        </Table.Summary.Row>
                    );
                }}
            />


        </div>
    );
}

// 🔹 ฟังก์ชันคำนวณ Suggestion Plan
function suggestRLVPlan({ totalADM, totalRLV, currentDate = new Date() }) {
    const currentMonth = currentDate.getMonth(); // 0-11
    const currentQuarter = Math.floor(currentMonth / 3) + 1;

    // วันสุดท้ายของไตรมาส
    const lastMonthOfQuarter = currentQuarter * 3 - 1;
    const lastDayOfQuarter = new Date(
        currentDate.getFullYear(),
        lastMonthOfQuarter + 1,
        0
    );

    // เหลือวันทำงานในไตรมาส (Mon-Fri)
    let daysLeft = 0;
    const date = new Date(currentDate);
    while (date <= lastDayOfQuarter) {
        const day = date.getDay();
        if (day !== 0 && day !== 6) daysLeft++;
        date.setDate(date.getDate() + 1);
    }

    const remainingRLV = Math.max(totalADM - totalRLV, 0);
    const dailyGoal = daysLeft > 0 ? remainingRLV / daysLeft : remainingRLV;

    return {
        remainingRLV,
        daysLeft,
        dailyGoal: Number(dailyGoal.toFixed(2)),
        quarter: currentQuarter,
    };
}

// 🔹 PortionBar ใช้ Tailwind
const PortionBar = ({ totals }) => {
    const { totalADM, totalRLV } = totals;
const rlvPercentage = totalADM ? Math.min((totalRLV / totalADM) * 100, 100) : 0;
    return (
        <div className="w-full mt-2">
            <div className="relative w-full h-8 border border-gray-300 rounded overflow-hidden bg-gray-200">
                {/* ADM bar = 100% */}
                <div className="absolute top-0 left-0 w-full h-full bg-red-400 flex items-center justify-end pr-5 text-white font-bold text-sm">
                    ADM: {totalADM}
                </div>

                {/* RLV bar = % ของ ADM */}
                <div
                    className={`absolute top-0 left-0 h-full flex items-center justify-end pr-5 text-white font-bold text-sm transition-all duration-300 ${rlvPercentage > 100 ? "bg-red-500" : "bg-green-500"
                        }`}
                    style={{ width: `${rlvPercentage}%` }}
                >
                    RLV: {totalRLV} ({Math.round(rlvPercentage)}%)
                </div>
            </div>
        </div>
    );
};


// 🔹 Suggestion Plan Component
const RLVSuggestion = ({ totals, currentDate = new Date() }) => {
    const plan = suggestRLVPlan({ ...totals, currentDate });

    if (plan.remainingRLV <= 0) {
        return <div className="text-green-600 mt-2">RLV ของคุณถึงเป้าแล้ว 🎉</div>;
    }

    return (
        <div className="text-sm text-gray-800 mt-2 space-y-1">
            <p>ไตรมาส {plan.quarter}</p>
            <p>
                เหลือ RLV อีก <strong>{plan.remainingRLV}</strong> ชั่วโมง
            </p>
            <p>
                จำนวนวันทำงานที่เหลือ: <strong>{plan.daysLeft}</strong> วัน
            </p>
            <p>
                แนะนำเก็บเฉลี่ยวันละ: <strong>{plan.dailyGoal}</strong> ชั่วโมง/วัน
            </p>
        </div>
    );
};

// 🔹 Component หลัก
const RLVTracker = ({ totals, currentDate }) => {
    return (
        <Card className={'p-3 gap-1!'}>
            <h2 className="text-lg font-bold mb-2">RLV vs ADM Tracker</h2>
            <PortionBar totals={totals} />
            <RLVSuggestion totals={totals} currentDate={currentDate} />
            <RLVDailySuggestion totals={totals} currentDate={currentDate} />
        </Card>
    );
};


function suggestRLVDailyPlan({ totalADM, totalRLV, currentDate = dayjs() }) {
    const MAX_HOURS_PER_DAY = 8;


    const currentMonth = currentDate.getMonth();
    const currentQuarter = Math.floor(currentMonth / 3) + 1;
    const lastMonthOfQuarter = currentQuarter * 3 - 1;
    const lastDayOfQuarter = new Date(currentDate.getFullYear(), lastMonthOfQuarter + 1, 0);

    // หา array วันทำงาน
    const workDays = [];
    const date = new Date(currentDate);
    while (date <= lastDayOfQuarter) {
        const day = date.getDay();
        if (day !== 0 && day !== 6) workDays.push(new Date(date)); // skip Sat/Sun
        date.setDate(date.getDate() + 1);
    }

    const remainingRLV = Math.max(totalADM - totalRLV, 0);
    const dailyGoal = Math.min(remainingRLV / workDays.length, MAX_HOURS_PER_DAY);

    const plan = workDays.map(d => ({
        date: new Date(d),
        goal: Number(dailyGoal.toFixed(2)),
    }));

    return {
        quarter: currentQuarter,
        remainingRLV,
        daysLeft: workDays.length,
        dailyPlan: plan,
    };
}
const RLVDailySuggestion = ({ totals, currentDate = dayjs() }) => {
    const plan = suggestRLVDailyPlan({ ...totals, currentDate });

    if (plan.remainingRLV <= 0) {
        return <div className="text-green-600 mt-2"></div>;
    }

    // check if plan achievable
    const achievable = plan.dailyPlan.reduce((sum, d) => sum + d.goal, 0) >= plan.remainingRLV;

    return (
        <div className="mt-2 text-sm text-gray-800">
            <p className="font-bold mb-1">ไตรมาส {plan.quarter} - แผนเก็บ RLV รายวัน</p>

            {!achievable && (
                <div className="text-red-600 mb-2">
                    ⚠️ ไม่สามารถเก็บ RLV ครบ {plan.remainingRLV} ชม. ภายในวันทำงานที่เหลือ (max 8 ชม./วัน)
                </div>
            )}

            <div className="grid grid-cols-2 gap-2">
                {plan.dailyPlan.map((d, idx) => (
                    <div
                        key={idx}
                        className={`flex justify-between p-1 border rounded ${d.goal >= 8 ? "bg-red-100" : "bg-gray-50"
                            }`}
                    >
                        <span>{d.date.toLocaleDateString("th-TH", { weekday: "short", day: "numeric", month: "short" })}</span>
                        <span className="font-semibold">{d.goal} ชม.</span>
                    </div>
                ))}
            </div>
        </div>
    );
};


function buildChartData(data) {
    const map = {};

    data.forEach(d => {
        if (!d.start || !d.end) return;

        const month = d.month;

        if (!map[month]) {
            map[month] = {
                month,
                hours: 0,
                adm: 0,
                rlv: 0
            };
        }

        map[month].hours += calcWorkHours(d.start, d.end, d.noLunch);
        map[month].adm += calcADM(d.start, d.end, d.date, d.leave);
        map[month].rlv += calcRLV(d.start, d.end, d.date, d.noLunch, d.extraHours);
    });

    return Object.values(map).sort((a, b) => a.month - b.month);
}

function buildHeatmapData(data) {
    const map = {};

    data.forEach(d => {
        if (!d.date) return;

        // 👉 แปลงเป็น YYYY-MM-DD (เอาปี fix ไปก่อน)
        const [, dm] = d.date.split(" ");
        const [day, month] = dm.split("/");

        const key = `2026-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;

        const hours = calcWorkHours(d.start, d.end, d.noLunch);

        map[key] = hours;
    });

    return map;
}

function buildCalendarMatrix(year = 2026) {
    const start = new Date(`${year}-01-01`);
    const end = new Date(`${year}-12-31`);

    // 👉 เลื่อน start ไปวันอาทิตย์
    const firstDay = new Date(start);
    firstDay.setDate(firstDay.getDate() - firstDay.getDay());

    const matrix = [];
    let current = new Date(firstDay);

    while (current <= end || current.getDay() !== 0) {
        const week = [];

        for (let i = 0; i < 7; i++) {
            week.push(new Date(current));
            current.setDate(current.getDate() + 1);
        }

        matrix.push(week);
    }

    return matrix;
}

function getColor(hours) {
    if (!hours) return "bg-gray-200";
    if (hours < 8) return "bg-yellow-200";
    if (hours === 8) return "bg-green-400";
    if (hours > 8) return "bg-green-600";
}


export function TimesheetHeatmap({ data }) {
    const heatmap = buildHeatmapData(data);
    const weeks = buildCalendarMatrix(2026);
    return (
        <Card className="mt-6">
            <CardHeader>
                <CardTitle>Work Heatmap</CardTitle>
            </CardHeader>

            <CardContent>
                <div className="flex">
                    {/* Day labels */}
                    <div className="flex flex-col justify-between mr-2 text-xs text-muted-foreground">
                        {dayLabels.map((d, i) => (
                            <div key={i} className="h-5 flex items-center">
                                {i % 2 === 1 ? d : ""} {/* แสดง Mon Wed Fri */}
                            </div>
                        ))}
                    </div>

                    {/* Heatmap */}
                    <TooltipProvider>
                        <div className="flex gap-1 overflow-x-auto">
                            {weeks.map((week, wi) => (
                                <div key={wi} className="flex flex-col gap-1">
                                    {week.map((date, di) => {
                                        const key = date.toISOString().slice(0, 10);
                                        const hours = heatmap[key] || 0;

                                        return (
                                            <ShadcnTooltip key={di}>
                                                <TooltipTrigger asChild>
                                                    <div
                                                        className={cn(
                                                            "w-3 h-3 rounded cursor-pointer hover:scale-110 transition",
                                                            getColor(hours)
                                                        )}
                                                    />
                                                </TooltipTrigger>

                                                <TooltipContent>
                                                    <div className="text-xs">
                                                        <div className="font-medium">
                                                            {date.toDateString()}
                                                        </div>
                                                        <div>{hours} hrs</div>
                                                    </div>
                                                </TooltipContent>
                                            </ShadcnTooltip>
                                        );
                                    })}
                                </div>
                            ))}
                        </div>
                    </TooltipProvider>
                </div>

                {/* 🔹 Legend */}
                <div className="flex items-center gap-2 mt-2 text-xs">
                    <span>Less</span>
                    <div className="w-3 h-3 bg-muted" />
                    <div className="w-3 h-3 bg-yellow-200" />
                    <div className="w-3 h-3 bg-emerald-400" />
                    <div className="w-3 h-3 bg-emerald-600" />
                    <div className="w-3 h-3 bg-emerald-800" />
                    <span>More</span>
                </div>
            </CardContent>
        </Card>
    );
}

import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    Tooltip,
    Legend,
    ResponsiveContainer
} from "recharts";


const monthNames = [
    "", "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
];

export function TimesheetChart({ data }) {
    const chartData = buildChartData(data);

    return (
        <Card className="mt-6 w-1/3!">
            <CardHeader>
                <CardTitle>Timesheet Summary</CardTitle>
            </CardHeader>

            <CardContent>
                <div className="h-40.5 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={chartData}>
                            <XAxis
                                dataKey="month"
                                tickFormatter={(m) => monthNames[m]}
                            />
                            <YAxis />
                            <Tooltip
                                contentStyle={{
                                    borderRadius: "8px",
                                    border: "1px solid #e5e7eb"
                                }}
                            />
                            <Legend />
                            <Bar dataKey="hours" stackId="a" fill="#3b82f6" fillOpacity={0.9} />
                            <Bar dataKey="rlv" stackId="a" fill="#10b981" fillOpacity={0.9} />
                            <Bar dataKey="adm" stackId="a" fill="#f43f5e" fillOpacity={0.9} />
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </CardContent>
        </Card>
    );
}

/*

     */

// allow pasting 

/* const rows = document.querySelectorAll('tr[id^="dataRow|Panel_1|"]');

const result = [];
let currentDate = null;

rows.forEach(row => {
  const dateEl = row.querySelector('td.dateCell span[name="work_dt"]');

  // เก็บวันที่ล่าสุด (รองรับ rowspan)
  if (dateEl) {
    currentDate = dateEl.innerText.trim();
  }

  const startEl = row.querySelector('input[name="start_dttm"]');
  const endEl = row.querySelector('input[name="end_dttm"]');
  const totalEl = row.querySelector('.rowTotal div');

  result.push({
    date: currentDate,
    start: startEl?.value || null,
    end: endEl?.value || null,
    hours: totalEl?.innerText.trim() || null,
  });
});

console.log(result); */

/* 
const containers = document.querySelectorAll('div[id^="dateContainer|Panel_1|"]');

const result = [];

containers.forEach(container => {
  // 👉 เอาวันจาก header
  const header = container.querySelector('.printHeader');
  const dateFromHeader = header?.innerText || null;

  const rows = container.querySelectorAll('tr[id^="dataRow|Panel_1|"]');

  let currentDate = null;

  rows.forEach(row => {
    // 👉 fallback: ใช้ใน td (กรณีมี rowspan)
    const dateEl = row.querySelector('td.dateCell span[name="work_dt"]');

    if (dateEl) {
      currentDate = dateEl.innerText.trim();
    }

    const startEl = row.querySelector('input[name="start_dttm"]');
    const endEl = row.querySelector('input[name="end_dttm"]');
    const totalEl = row.querySelector('.rowTotal div');

    result.push({
      date: currentDate || dateFromHeader,
      start: startEl?.value || null,
      end: endEl?.value || null,
      hours: totalEl?.innerText.trim() || null,
    });
  });
});

console.log(result);

*/

