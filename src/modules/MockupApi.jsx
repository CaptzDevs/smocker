import { Button, Form, Input, Table, Space, Card , message } from "antd"
import React,{ useState, useMemo } from "react"

import {
  DndContext,
  closestCenter
} from "@dnd-kit/core"

import {
  SortableContext,
  verticalListSortingStrategy,
  useSortable,
  arrayMove
} from "@dnd-kit/sortable"

import { CSS } from "@dnd-kit/utilities"
import Title from "antd/es/typography/Title"
import { Copy } from "lucide-react"

export const defaultActions = [
  "list",
  "detail",
  "create",
  "update",
  "delete",
]

function toTitleCase(str) {
  return str
    .replace(/([A-Z])/g, " $1")
    .replace(/^./, s => s.toUpperCase())
    .trim();
}

export const actionMap = {
  list: { method: "get", path: "" },
  detail: { method: "get", path: "/:uid" },
  create: { method: "post", path: "" },
  update: { method: "patch", path: "/:uid" },
  delete: { method: "delete", path: "/:uid" },
}

export default function MockApi() {

  const [resources, setResources] = useState([])
  const [name, setName] = useState("")

  const routes = useMemo(() => generateRoutes(resources), [resources])
  const code = useMemo(() => generateRouterCode(routes), [routes])


  const copyCode = async () => {

    if (!code) return

    await navigator.clipboard.writeText(code)
  message.success("Copied!")

  }

  const addResource = () => {

    setResources(prev => [
      ...prev,
      {
        key: Date.now().toString(),
        name,
        actions: defaultActions
      }
    ])

    setName("")
  }

  const removeResource = (key) => {

    setResources(prev => prev.filter(r => r.key !== key))

  }

  const updateResource = (key, value) => {

    setResources(prev =>
      prev.map(r =>
        r.key === key ? { ...r, name: value } : r
      )
    )

  }

  const handleDragEnd = (event) => {

    const { active, over } = event

    if (active.id !== over?.id) {

      const oldIndex = resources.findIndex(i => i.key === active.id)
      const newIndex = resources.findIndex(i => i.key === over.id)

      setResources(arrayMove(resources, oldIndex, newIndex))

    }

  }

  const columns = [
    {
      title: "",
      width: 40,
      render: (_, record) => (
        <span className="cursor-move drag-handle">☰</span>
      )
    },
    {
      title: "Resource",
      dataIndex: "name",
      render: (_, record) => (
        <Input
          value={record.name}
          onChange={(e) =>
            updateResource(record.key, e.target.value)
          }
        />
      )
    },
    {
      title: "Action",
      render: (_, record) => (
        <Space>
          <Button danger onClick={() => removeResource(record.key)}>
            Delete
          </Button>
        </Space>
      )
    }
  ]

  return (

    <div className="grid grid-cols-12 items-start justify-center w-full p-10 gap-2 ">

      <Card className="col-span-12">
        <Title level={3}>Resouces</Title>

        <Form layout="inline" style={{ marginBottom: 20 }}>

          <Form.Item label="Resource">
            <Input
              placeholder="admins"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </Form.Item>

          <Button type="primary" onClick={addResource}>
            Add
          </Button>

        </Form>

        <DndContext
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >

          <SortableContext
            items={resources.map(i => i.key)}
            strategy={verticalListSortingStrategy}
          >

            <Table
              rowKey="key"
              columns={columns}
              dataSource={resources}
              pagination={false}
              components={{
                body: {
                  row: SortableRow
                }
              }}
            />

          </SortableContext>

        </DndContext>
      </Card>
      <Card className="col-span-12">
        <div className="flex items-center justify-end">
          <Button onClick={copyCode}>
            <Copy size={16} /> Copy
          </Button>
        </div>

        <h3 style={{ marginTop: 40 }}>Generated API</h3>

        <pre className="px-3">
          {code}
        </pre>
      </Card>
    </div>
  )
}


function SortableRow(props) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition
  } = useSortable({ id: props["data-row-key"] })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition
  }

  return (
    <tr
      {...props}
      ref={setNodeRef}
      style={style}
    >
      {React.Children.map(props.children, (child, index) => {

        if (index === 0) {
          return (
            <td
              key={index}
              {...attributes}
              {...listeners}
              style={{ cursor: "grab" }}
            >
              ☰
            </td>
          )
        }

        return child
      })}
    </tr>
  )
}

function generateRoutes(resources) {

  const routes = []

  resources.forEach(resource => {

    const base = `/v1/${resource.name}`

    resource.actions.forEach(action => {

      const config = actionMap[action]

      routes.push({
        method: config.method,
        path: base + config.path,
        action
      })

    })

  })

  return routes
}

function generateRouterCode(routes) {

  const grouped = {}

  routes.forEach(r => {

    const resource = r.path.split("/")[2] // admins, users

    if (!grouped[resource]) grouped[resource] = []

    grouped[resource].push(
      `apiRouter.${r.method}('${r.path}', ${toTitleCase(resource).slice(0, -1)}Controller.${r.action});`
    )

  })

  return Object.values(grouped)
    .map(group => group.join("\n"))
    .join("\n\n")   // เว้นบรรทัดระหว่าง resource

}

