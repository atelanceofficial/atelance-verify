import os,subprocess,sys,tempfile
sys.path.insert(0,'.')
from atelance_verify import cli
r=tempfile.mkdtemp();g=lambda *a:subprocess.run(['git','-C',r,'-c','user.name=a','-c','user.email=a@a',*a],check=True,capture_output=True)
g('init','-q');open(r+'/a','w').write('a');g('add','.');g('commit','-qm','1');os.mkdir(r+'/f');open(r+'/f/b','w').write('b');g('add','.');g('commit','-qm','2');g('config','uploadpack.allowFilter','true')
c=tempfile.mkdtemp()+'/clone';subprocess.run(['git','clone','-q','--filter=tree:0','file://'+r,c],check=True)
first=g('rev-parse','HEAD~1').stdout.decode().strip();subprocess.run(['git','-C',c,'update-ref','HEAD',first],check=True)
real=subprocess.run
def spy(a,**k):
    x=real(a,**k);print(a[-6:],x.returncode,x.stderr);return x
cli.subprocess.run=spy
try: print(cli.git_status(c))
except cli.ReviewError as e: print('neden:',e.reason)
