import React, { useEffect, useMemo, useState } from 'react'
import { BellOn, BellOff, Edit, Check, Trash } from './icons.jsx'

const LS_KEY = 'todos-react.v1'
const THEME_KEY = 'theme'

function useLocalStorageState(key, initial){
  const [value, setValue] = useState(()=>{
    try{
      const raw = localStorage.getItem(key)
      return raw ? JSON.parse(raw) : initial
    }catch{ return initial }
  })
  useEffect(()=>{ localStorage.setItem(key, JSON.stringify(value)) }, [key, value])
  return [value, setValue]
}

function Toast({ t, onDone }){
  useEffect(()=>{
    const id = setTimeout(onDone, t.ms ?? 2200)
    return ()=>clearTimeout(id)
  },[])
  return <div className={'toast ' + (t.type || 'success')}>{t.msg}</div>
}

function Modal({ open, title, msg, onClose }){
  if(!open) return null
  return (
    <div className="modal" role="dialog" aria-modal="true" onClick={(e)=>{ if(e.target===e.currentTarget) onClose() }}>
      <div className="modal-card">
        <button className="modal-close" aria-label="Đóng" onClick={onClose}>×</button>
        <h2>{title}</h2>
        <p>{msg}</p>
      </div>
    </div>
  )
}

export default function App(){
  const [todos, setTodos] = useLocalStorageState(LS_KEY, [])
  const [tab, setTab] = useState('todo')
  const [query, setQuery] = useState('')
  const [toasts, setToasts] = useState([])
  const [modal, setModal] = useState({ open:false, title:'', msg:'' })

  // Theme
  const [theme, setTheme] = useState(()=> localStorage.getItem(THEME_KEY) || 'light')
  useEffect(()=>{
    const root = document.documentElement
    if(theme==='dark'){ root.classList.add('dark') } else { root.classList.remove('dark') }
    localStorage.setItem(THEME_KEY, theme)
  }, [theme])

  // Notifications permission once
  useEffect(()=>{
    if('Notification' in window && Notification.permission!=='granted'){
      try{ Notification.requestPermission() }catch{}
    }
  }, [])

  // Reminder checker
  useEffect(()=>{
    const tick = () => {
      const now = new Date()
      setTodos(prev => prev.map(t=>{
        if(t.completed || !t.notify || !t.dueISO || t.alerted) return t
        const due = new Date(t.dueISO)
        if(now >= due){
          setModal({ open:true, title:'Time to do', msg:t.title })
          if('Notification' in window && Notification.permission==='granted'){
            try{ new Notification('Time to do', { body: t.title }) }catch{}
          }
          return { ...t, alerted:true }
        }
        return t
      }))
    }
    const id = setInterval(tick, 20000)
    tick()
    return ()=>clearInterval(id)
  }, [setTodos])

  const filtered = useMemo(()=>{
    const q = query.trim().toLowerCase()
    const ok = t => !q || t.title.toLowerCase().includes(q) || (t.desc||'').toLowerCase().includes(q)
    return todos.filter(ok)
  }, [todos, query])

  const todoList = filtered.filter(t=>!t.completed).sort((a,b)=> new Date(a.dueISO||0) - new Date(b.dueISO||0))
  const doneList = filtered.filter(t=>t.completed).sort((a,b)=> new Date(a.dueISO||0) - new Date(b.dueISO||0))

  function showToast(msg, type='success', ms=2200){
    const t = { id: crypto.randomUUID(), msg, type, ms }
    setToasts(list => [...list, t])
  }

  function addTodo(e){
    e.preventDefault()
    const form = e.target
    const title = form.title.value.trim()
    const desc = form.desc.value.trim()
    const date = form.date.value
    const time = form.time.value
    if(!title){ showToast('Vui lòng nhập tiêu đề', 'error'); return }
    const dueISO = (date && time) ? new Date(`${date}T${time}`).toISOString() : (date ? new Date(`${date}T00:00`).toISOString() : '')
    const t = { id:crypto.randomUUID(), title, desc, dueISO, completed:false, notify:true, alerted:false }
    setTodos(v=>[...v, t])
    form.reset()
    showToast('Đã thêm công việc!')
  }

  function toggleBell(id){
    setTodos(list=>list.map(t=> t.id===id ? ({...t, notify:!t.notify, alerted: !t.notify ? false : t.alerted}) : t))
    // toast info
    const t = todos.find(x=>x.id===id)
    if(t) showToast(t.notify ? 'Đã tắt thông báo giờ' : 'Đã bật thông báo giờ', 'info')
  }

  function editTodo(id){
    const t = todos.find(x=>x.id===id)
    if(!t) return
    const newTitle = prompt('Sửa tiêu đề:', t.title)
    if(newTitle===null) return
    const newDesc = prompt('Sửa mô tả:', t.desc||'')
    if(newDesc===null) return
    const current = t.dueISO ? new Date(t.dueISO).toISOString().slice(0,16).replace('T',' ') : ''
    const newTime = prompt('Sửa thời gian (YYYY-MM-DD HH:MM) - bỏ trống nếu không:', current)
    setTodos(list=>list.map(x=>{
      if(x.id!==id) return x
      let dueISO = x.dueISO
      if(newTime && newTime.trim()){
        const d = new Date(newTime.replace(' ','T'))
        if(!isNaN(d)) dueISO = d.toISOString()
      }else{ dueISO = '' }
      return {...x, title:newTitle.trim()||x.title, desc:newDesc.trim(), dueISO, alerted:false}
    }))
    showToast('Đã cập nhật công việc')
  }

  function toggleComplete(id){
    const t = todos.find(x=>x.id===id)
    setTodos(list=>list.map(x=> x.id===id ? ({...x, completed:!x.completed}) : x))
    if(t) setModal({ open:true, title:'Completed', msg:t.title })
  }

  function removeTodo(id){
    setTodos(list=>list.filter(t=>t.id!==id))
    showToast('Đã xóa công việc', 'error')
  }

  return (
    <>
      <header className="container">
        <h1>My Todos</h1>
        <button id="themeToggle" className="theme-btn" aria-label="Đổi giao diện"
          onClick={()=> setTheme(theme==='dark'?'light':'dark')}>
          <span className="theme-icon">{theme==='dark'?'☀️':'🌙'}</span>
          <span className="theme-text">{theme==='dark'?'Light':'Dark'}</span>
        </button>
      </header>

      <main className="container">
        <form className="add-box" onSubmit={addTodo}>
          <div className="field">
            <label htmlFor="title">Title:</label>
            <input id="title" name="title" type="text" placeholder="What's the title of your To Do?" />
          </div>
          <div className="field">
            <label htmlFor="desc">Description:</label>
            <input id="desc" name="desc" type="text" placeholder="What's the description of your To Do?" />
          </div>
          <div className="field when">
            <label htmlFor="date">Date:</label>
            <input id="date" name="date" type="date" />
          </div>
          <div className="field when">
            <label htmlFor="time">Time:</label>
            <input id="time" name="time" type="time" />
          </div>
          <button className="accent" type="submit">Add</button>
        </form>

        <section className="toolbar">
          <div className="tabs">
            <button className={'tab ' + (tab==='todo'?'active':'')} onClick={()=>setTab('todo')}>To Do</button>
            <button className={'tab ' + (tab==='done'?'active':'')} onClick={()=>setTab('done')}>Completed</button>
          </div>
          <input className="search" type="text" placeholder="Search... (không có thông báo)" value={query} onChange={e=>setQuery(e.target.value)} />
        </section>

        <section id="lists">
          <ul id="todoList" className={'list ' + (tab!=='todo'?'hidden':'')}>
            {todoList.map(t=>(
              <li key={t.id} className={'item' + (t.completed?' done':'')}>
                <div className="item-main">
                  <div className="titles">
                    <h3 className="t">{t.title}</h3>
                    <p className="d">{t.desc}</p>
                    <p className="due">{t.dueISO ? ('Reminder: ' + new Date(t.dueISO).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'}) + ' • ' + new Date(t.dueISO).toLocaleDateString()) : 'No reminder time'}</p>
                  </div>
                </div>
                <div className="actions">
                  <button className="icon btn-bell" title="Toggle reminder" aria-label="Toggle reminder" onClick={()=>toggleBell(t.id)}>
                    {t.notify ? <BellOn/> : <BellOff/>}
                  </button>
                  <button className="icon btn-edit" title="Edit" aria-label="Edit" onClick={()=>editTodo(t.id)}><Edit/></button>
                  <button className="icon btn-complete" title="Mark complete" aria-label="Complete" onClick={()=>toggleComplete(t.id)}><Check/></button>
                  <button className="icon btn-delete" title="Delete" aria-label="Delete" onClick={()=>removeTodo(t.id)}><Trash/></button>
                </div>
              </li>
            ))}
          </ul>

          <ul id="doneList" className={'list ' + (tab!=='done'?'hidden':'')}>
            {doneList.map(t=>(
              <li key={t.id} className={'item done'}>
                <div className="item-main">
                  <div className="titles">
                    <h3 className="t">{t.title}</h3>
                    <p className="d">{t.desc}</p>
                    <p className="due">{t.dueISO ? ('Reminder: ' + new Date(t.dueISO).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'}) + ' • ' + new Date(t.dueISO).toLocaleDateString()) : 'No reminder time'}</p>
                  </div>
                </div>
                <div className="actions">
                  <button className="icon btn-bell" title="Toggle reminder" aria-label="Toggle reminder" onClick={()=>toggleBell(t.id)}>
                    {t.notify ? <BellOn/> : <BellOff/>}
                  </button>
                  <button className="icon btn-edit" title="Edit" aria-label="Edit" onClick={()=>editTodo(t.id)}><Edit/></button>
                  <button className="icon btn-complete" title="Mark complete" aria-label="Complete" onClick={()=>toggleComplete(t.id)}><Check/></button>
                  <button className="icon btn-delete" title="Delete" aria-label="Delete" onClick={()=>removeTodo(t.id)}><Trash/></button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <div id="toastWrap" className="toast-wrap" aria-live="polite" aria-atomic="true">
        {toasts.map(t=>(
          <Toast key={t.id} t={t} onDone={()=> setToasts(list => list.filter(x=>x.id!==t.id)) }/>
        ))}
      </div>

      <Modal open={modal.open} title={modal.title} msg={modal.msg} onClose={()=>setModal({open:false, title:'', msg:''})} />
    </>
  )
}
